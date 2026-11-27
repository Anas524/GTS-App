<?php

namespace App\Http\Controllers;

use App\Models\DhFolder;
use App\Models\DhRecord;
use Illuminate\Http\Request;
use App\Models\DhRecordAttachment;
use App\Models\DhStarredItem;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use ZipArchive;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;

class DocumentHubController extends Controller
{
    public function __construct()
    {
        // both admin & consultant must be logged in
        $this->middleware('auth');
    }

    // List folders (root only)
    public function index()
    {
        $folders = DhFolder::with([
            'records.attachments' => function ($q) {
                $q->where('is_trashed', false);
            },
            'children' => function ($q) {
                $q->where('is_trashed', false)->orderBy('created_at', 'desc');
            },
            'children.records.attachments' => function ($q) {
                $q->where('is_trashed', false);
            },
        ])
            ->whereNull('parent_id')
            ->where('is_trashed', false)
            ->orderBy('created_at', 'desc')
            ->get();

        $existingNames = $folders->pluck('folder_name')
            ->map(function ($n) {
                return mb_strtolower(trim($n));
            })
            ->values()
            ->all();

        session([
            'dh_trash_back_url' => route('dh.index'),
            'dh_trash_back_label' => 'Back to Document Hub',
        ]);

        $starredFolderIds = DhStarredItem::where('user_id', Auth::id())
            ->where('item_type', 'folder')
            ->pluck('item_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        return view('admin.dh.index', compact('folders', 'existingNames', 'starredFolderIds'));
    }

    // Create folder or subfolder (index + show modals)
    public function storeFolder(Request $request)
    {
        $data = $request->validate([
            'folder_name' => ['required', 'string', 'max:150'],
            'month_label' => ['nullable', 'string', 'max:50'],
            'remarks'     => ['nullable', 'string'],
            'parent_id'   => ['nullable', 'exists:dh_folders,id'],
        ]);

        $folder = DhFolder::create($data);

        if (!empty($data['parent_id'])) {
            return redirect()
                ->route('dh.show', $data['parent_id'])
                ->with('status', 'Folder created.');
        }

        return redirect()
            ->route('dh.show', $folder)
            ->with('status', 'Folder created.');
    }

    public function show(DhFolder $folder)
    {
        if ($folder->is_trashed) {
            abort(404);
        }

        $folder->load([
            'children' => function ($q) {
                $q->where('is_trashed', false)->orderBy('created_at', 'desc');
            },
            'parent',
            'parent.parent',
            'parent.parent.parent',
            'parent.parent.parent.parent',
        ]);

        $subfolders = $folder->children;

        $records = $folder->records()
            ->with(['attachments' => function ($q) {
                $q->where('is_trashed', false);
            }])
            ->latest('doc_date')
            ->get();

        $folderOptions = DhFolder::query()
            ->where('is_trashed', false)
            ->where('id', '!=', $folder->id)
            ->orderBy('folder_name')
            ->get(['id', 'folder_name', 'parent_id']);

        $moveFolderOptions = DhFolder::query()
            ->where('is_trashed', false)
            ->orderBy('folder_name')
            ->get([
                'id',
                'folder_name',
                'parent_id',
            ]);

        // Get the current user's starred folder IDs
        $starredFolderIds = DhStarredItem::where('user_id', Auth::id())
            ->where('item_type', 'folder')
            ->pluck('item_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        // Get the current user's starred file attachment IDs
        $starredAttachmentIds = DhStarredItem::where('user_id', Auth::id())
            ->where('item_type', 'file')
            ->pluck('item_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $breadcrumbs = collect();
        $current = $folder;

        while ($current) {
            $breadcrumbs->prepend($current);
            $current = $current->parent;
        }

        session([
            'dh_trash_back_url' => route('dh.show', $folder),
            'dh_trash_back_label' => 'Back to Folder: ' . $folder->folder_name,
        ]);

        return view('admin.dh.show', compact(
            'folder',
            'subfolders',
            'records',
            'folderOptions',
            'moveFolderOptions',
            'breadcrumbs',
            'starredFolderIds',
            'starredAttachmentIds'
        ));
    }

    // Add a row (no file yet)
    public function storeRecord(DhFolder $folder, Request $request)
    {
        /** @var \App\Models\User|null $user */
        $user = $request->user();
        if (!$user || (!$user->isAdmin() && !$user->isConsultant())) {
            abort(403);
        }

        $data = $request->validate([
            'doc_date'    => ['nullable', 'date'],
            'description' => ['nullable', 'string'],
        ]);

        $data['folder_id'] = $folder->id;

        DhRecord::create($data);

        return back()->with('status', 'Record added.');
    }

    // Upload / replace file for a record
    public function uploadFile(DhRecord $record, Request $request)
    {
        $user = $request->user();
        if (!$user || (!$user->isAdmin() && !$user->isConsultant())) {
            abort(403);
        }

        $request->validate([
            'description' => ['nullable', 'string', 'max:1000'],
            'files'       => ['required', 'array', 'min:1'],
            'files.*'     => ['file', 'max:25600', 'mimes:pdf,jpg,jpeg,png,webp,xls,xlsx,csv'], // 25MB
        ]);

        foreach ($request->file('files') as $file) {
            $path = $file->store('dh-files', 'public');

            DhRecordAttachment::create([
                'record_id'     => $record->id,
                'file_path'     => $path,
                'original_name' => $file->getClientOriginalName(),
                'description'   => $request->input('description'),
                'mime'          => $file->getClientMimeType(),
                'size'          => $file->getSize(),
            ]);
        }

        return back()->with('status', 'Files uploaded.');
    }

    // Download / view attachment
    public function download(DhRecord $record, Request $request)
    {
        if (!$record->file_path) {
            abort(404);
        }

        $fullPath     = Storage::disk('public')->path($record->file_path);
        $downloadName = $record->original_name ?: 'document.pdf';

        // Inline for iframe
        if ($request->boolean('inline')) {
            return response()->file($fullPath, [
                'Content-Disposition' => 'inline; filename="' . $downloadName . '"',
            ]);
        }

        // Normal download
        return response()->download($fullPath, $downloadName);
    }

    public function subfolderIndex(DhFolder $folder)
    {
        if ($folder->is_trashed) {
            abort(404);
        }

        $subfolders = $folder->children()
            ->with([
                'records.attachments' => function ($q) {
                    $q->where('is_trashed', false);
                },
                'children',
            ])
            ->where('is_trashed', false)
            ->orderBy('created_at', 'desc')
            ->get();

        $existingSubNames = $subfolders->pluck('folder_name')
            ->map(function ($n) {
                return mb_strtolower(trim($n));
            })
            ->values()
            ->all();

        $moveFolderOptions = DhFolder::query()
            ->where('is_trashed', false)
            ->orderBy('folder_name')
            ->get([
                'id',
                'folder_name',
                'parent_id',
            ]);

        session([
            'dh_trash_back_url' => route('dh.subfolders.index', $folder),
            'dh_trash_back_label' => 'Back to Subfolders: ' . $folder->folder_name,
        ]);

        return view('admin.dh.subfolders', compact('folder', 'subfolders', 'existingSubNames', 'moveFolderOptions'));
    }

    public function destroyRecord(DhRecord $record)
    {
        // delete file if exists
        if ($record->file_path) {
            Storage::disk('public')->delete($record->file_path);
        }

        $record->delete();

        return back()->with('status', 'Record deleted.');
    }

    public function destroy(DhFolder $folder)
    {
        // Remember parent BEFORE deleting
        $parentId = $folder->parent_id;

        // Recursively delete this folder, its subfolders, records and files
        $this->deleteFolderRecursive($folder);

        // If this was a subfolder → go back to that parent's subfolders page
        if ($parentId) {
            return redirect()
                ->route('dh.subfolders.index', $parentId)
                ->with('status', 'Subfolder deleted.');
        }

        // Root folder → go back to main Document Hub
        return redirect()
            ->route('dh.index')
            ->with('status', 'Folder deleted.');
    }

    protected function deleteFolderRecursive(DhFolder $folder)
    {
        // Load relations so we can traverse
        $folder->load(['records', 'children']);

        // Delete files for this folder's records
        foreach ($folder->records as $rec) {
            if ($rec->file_path) {
                Storage::disk('public')->delete($rec->file_path);
            }
            $rec->delete();
        }

        // Recurse into children
        foreach ($folder->children as $child) {
            $this->deleteFolderRecursive($child);
        }

        // Finally delete the folder itself
        $folder->delete();
    }

    public function downloadAll(DhFolder $folder)
    {
        $zip = new \ZipArchive();

        $safeName = \Illuminate\Support\Str::slug($folder->folder_name ?: 'folder');
        $zipName = $safeName . '-' . now()->format('Ymd-His') . '.zip';

        $tempDir = storage_path('app/temp');
        if (!is_dir($tempDir)) {
            mkdir($tempDir, 0755, true);
        }

        $zipPath = $tempDir . '/' . $zipName;

        if ($zip->open($zipPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            abort(500, 'Could not create ZIP file.');
        }

        $addedAny = $this->addFolderToZip($zip, $folder, $safeName);

        $zip->close();

        if (!$addedAny) {
            if (file_exists($zipPath)) {
                @unlink($zipPath);
            }

            return back()->with('status', 'No files to download in this folder.');
        }

        return response()->download($zipPath, $zipName)->deleteFileAfterSend(true);
    }

    /**
     * Recursively add a folder and all nested subfolders/files into the zip.
     */
    protected function addFolderToZip(\ZipArchive $zip, \App\Models\DhFolder $folder, string $basePath = ''): bool
    {
        $addedAny = false;

        $folder->load([
            'records.attachments' => function ($q) {
                $q->where('is_trashed', false)->orderBy('id');
            },
            'children' => function ($q) {
                $q->where('is_trashed', false)->orderBy('created_at', 'desc');
            },
        ]);

        $currentFolderPath = trim($basePath, '/');

        if ($currentFolderPath !== '') {
            $zip->addEmptyDir($currentFolderPath);
        }

        foreach ($folder->records as $record) {
            foreach (($record->attachments ?? collect()) as $att) {
                if (!$att->file_path) {
                    continue;
                }

                $fullPath = \Illuminate\Support\Facades\Storage::disk('public')->path($att->file_path);

                if (!file_exists($fullPath)) {
                    continue;
                }

                $originalName = $att->original_name ?: basename($fullPath);
                $nameInZip = $currentFolderPath !== ''
                    ? $currentFolderPath . '/' . $originalName
                    : $originalName;

                $nameInZip = $this->getUniqueZipPath($zip, $nameInZip);

                $zip->addFile($fullPath, $nameInZip);
                $addedAny = true;
            }
        }

        foreach ($folder->children as $childFolder) {
            $childSafeName = \Illuminate\Support\Str::slug($childFolder->folder_name ?: ('folder-' . $childFolder->id));
            $childPath = $currentFolderPath !== ''
                ? $currentFolderPath . '/' . $childSafeName
                : $childSafeName;

            if ($this->addFolderToZip($zip, $childFolder, $childPath)) {
                $addedAny = true;
            }
        }

        return $addedAny;
    }

    /**
     * Ensure duplicate file names inside the same zip path become unique.
     */
    protected function getUniqueZipPath(\ZipArchive $zip, string $path): string
    {
        $dir = pathinfo($path, PATHINFO_DIRNAME);
        $dir = $dir === '.' ? '' : $dir;

        $filename = pathinfo($path, PATHINFO_FILENAME);
        $extension = pathinfo($path, PATHINFO_EXTENSION);

        $candidate = $path;
        $n = 1;

        while ($zip->locateName($candidate) !== false) {
            $suffix = ' (' . $n++ . ')';
            $newName = $filename . $suffix . ($extension ? '.' . $extension : '');
            $candidate = $dir !== '' ? $dir . '/' . $newName : $newName;
        }

        return $candidate;
    }

    public function recordAttachments(DhRecord $record)
    {
        $record->load(['attachments' => function ($q) {
            $q->where('is_trashed', false);
        }]);

        return response()->json([
            'items' => $record->attachments->map(fn($a) => [
                'id' => $a->id,
                'name' => $a->original_name ?: 'Attachment',
                'inline_url' => route('dh.attachments.download', [$a, 'inline' => 1]),
                'download_url' => route('dh.attachments.download', $a),
            ])->values()->all()
        ]);
    }

    public function downloadAttachment(DhRecordAttachment $att, Request $request)
    {
        $fullPath = Storage::disk('public')->path($att->file_path);
        if (!file_exists($fullPath)) abort(404);

        $downloadName = $att->original_name ?: 'document.pdf';

        if ($request->boolean('inline')) {
            return response()->file($fullPath, [
                'Content-Disposition' => 'inline; filename="' . $downloadName . '"',
            ]);
        }

        return response()->download($fullPath, $downloadName);
    }

    public function downloadRecordAll(DhRecord $record)
    {
        $record->load(['attachments' => function ($q) {
            $q->where('is_trashed', false);
        }]);

        if ($record->attachments->isEmpty()) {
            return back()->with('status', 'No attachments to download.');
        }

        $zip = new \ZipArchive();

        $safe = \Illuminate\Support\Str::slug($record->description ?: ('record-' . $record->id));
        $zipName = $safe . '-' . now()->format('Ymd-His') . '.zip';

        $tempDir = storage_path('app/temp');
        if (!is_dir($tempDir)) {
            mkdir($tempDir, 0755, true);
        }

        $zipPath = $tempDir . '/' . $zipName;

        if ($zip->open($zipPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            abort(500, 'Could not create ZIP file.');
        }

        foreach ($record->attachments as $att) {
            if (!$att->file_path) continue;

            $fullPath = \Illuminate\Support\Facades\Storage::disk('public')->path($att->file_path);
            if (!file_exists($fullPath)) continue;

            $nameInZip = $att->original_name ?: basename($fullPath);

            $base = pathinfo($nameInZip, PATHINFO_FILENAME);
            $ext  = pathinfo($nameInZip, PATHINFO_EXTENSION);
            $n = 1;

            while ($zip->locateName($nameInZip) !== false) {
                $suffix = ' (' . $n++ . ')';
                $nameInZip = $base . $suffix . ($ext ? '.' . $ext : '');
            }

            $zip->addFile($fullPath, $nameInZip);
        }

        $zip->close();

        return response()->download($zipPath, $zipName)->deleteFileAfterSend(true);
    }

    public function deleteAttachment(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();

        if (!$user || (!$user->isAdmin() && !$user->isConsultant())) {
            abort(403);
        }

        if ($attachment->file_path) {
            Storage::disk('public')->delete($attachment->file_path);
        }

        $attachment->delete();

        return response()->json(['ok' => true]);
    }

    public function rename(Request $request, DhFolder $folder)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        if ($folder->is_trashed) {
            return back()->with('status', 'Cannot rename a folder in trash.');
        }

        $data = $request->validate([
            'folder_name' => ['required', 'string', 'max:150'],
        ]);

        $folder->update([
            'folder_name' => $data['folder_name'],
        ]);

        return back()->with('status', 'Folder renamed.');
    }

    public function updateFolderDescription(Request $request, DhFolder $folder)
    {
        $user = $request->user();

        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $data = $request->validate([
            'month_label' => ['nullable', 'string', 'max:100'],
            'remarks' => ['nullable', 'string', 'max:2000'],
        ]);

        $folder->update([
            'month_label' => $data['month_label'] ?: null,
            'remarks' => $data['remarks'] ?: null,
        ]);

        return back()->with('success', 'Folder details updated successfully.');
    }

    public function moveToTrash(Request $request, DhFolder $folder)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $this->markFolderTreeAsTrashed($folder, $user->id);

        return back()->with('status', 'Folder moved to trash.');
    }

    public function trashIndex()
    {
        $folders = DhFolder::with([
            'records.attachments',
            'children',
            'parent',
        ])
            ->where('is_trashed', true)
            ->orderByDesc('trashed_at')
            ->get();

        $attachments = DhRecordAttachment::with([
            'record.folder',
        ])
            ->where('is_trashed', true)
            ->orderByDesc('trashed_at')
            ->get();

        $backUrl = session('dh_trash_back_url', route('dh.index'));
        $backLabel = session('dh_trash_back_label', 'Back to My Drive');

        return view('admin.dh.trash', compact('folders', 'attachments', 'backUrl', 'backLabel'));
    }

    public function restore(Request $request, DhFolder $folder)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $this->restoreFolderTree($folder);

        return back()->with('status', 'Folder restored.');
    }

    public function quickUploadToFolder(DhFolder $folder, Request $request)
    {
        $user = $request->user();
        if (!$user || (!$user->isAdmin() && !$user->isConsultant())) {
            abort(403);
        }

        $data = $request->validate([
            'doc_date'     => ['nullable', 'date'],
            'description'  => ['nullable', 'string', 'max:1000'],
            'files'        => ['required', 'array', 'min:1'],
            'files.*'      => ['file', 'max:25600', 'mimes:pdf,jpg,jpeg,png,webp,mp4,mov,avi,webm,xls,xlsx,csv'],
        ]);

        foreach ($request->file('files', []) as $file) {
            $record = DhRecord::create([
                'folder_id'   => $folder->id,
                'doc_date'    => $data['doc_date'] ?? now()->toDateString(),
                'description' => null,
            ]);

            $path = $file->store('dh-files', 'public');

            DhRecordAttachment::create([
                'record_id'     => $record->id,
                'file_path'     => $path,
                'original_name' => $file->getClientOriginalName(),
                'description'   => $data['description'] ?? null,
                'mime'          => $file->getClientMimeType(),
                'size'          => $file->getSize(),
            ]);
        }

        return back()->with('status', 'Files uploaded to folder.');
    }

    protected function markFolderTreeAsTrashed(DhFolder $folder, ?int $userId = null): void
    {
        $folder->load('children');

        $folder->update([
            'is_trashed' => true,
            'trashed_at' => now(),
            'trashed_by' => $userId,
        ]);

        foreach ($folder->children as $child) {
            $this->markFolderTreeAsTrashed($child, $userId);
        }
    }

    protected function restoreFolderTree(DhFolder $folder): void
    {
        $folder->load('children');

        $folder->update([
            'is_trashed' => false,
            'trashed_at' => null,
            'trashed_by' => null,
        ]);

        foreach ($folder->children as $child) {
            $this->restoreFolderTree($child);
        }
    }

    public function renameAttachment(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        if ($attachment->is_trashed) {
            return back()->with('status', 'Cannot rename a file in trash.');
        }

        $data = $request->validate([
            'original_name' => ['required', 'string', 'max:255'],
        ]);

        $attachment->update([
            'original_name' => $data['original_name'],
        ]);

        return back()->with('status', 'File renamed.');
    }

    public function trashAttachment(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $attachment->update([
            'is_trashed' => true,
            'trashed_at' => now(),
            'trashed_by' => $user->id,
        ]);

        return back()->with('status', 'File moved to trash.');
    }

    public function restoreAttachment(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $attachment->update([
            'is_trashed' => false,
            'trashed_at' => null,
            'trashed_by' => null,
        ]);

        return back()->with('status', 'File restored.');
    }

    public function moveAttachment(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();

        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $data = $request->validate([
            'target_folder_id' => [
                'required',
                'integer',
                'exists:dh_folders,id',
            ],
        ]);

        $targetFolder = DhFolder::query()
            ->where('is_trashed', false)
            ->findOrFail($data['target_folder_id']);

        return DB::transaction(function () use ($attachment, $targetFolder) {

            // Lock and refresh the attachment to avoid processing
            // repeated move requests against stale data.
            $lockedAttachment = DhRecordAttachment::query()
                ->whereKey($attachment->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedAttachment->is_trashed) {
                return back()->with(
                    'status',
                    'Cannot move a file in trash.'
                );
            }

            // Get the attachment's latest source record.
            $sourceRecord = DhRecord::query()
                ->lockForUpdate()
                ->findOrFail($lockedAttachment->record_id);

            // Do not create a new record if the file is already
            // in the requested destination folder.
            if ((int) $sourceRecord->folder_id === (int) $targetFolder->id) {
                return redirect()
                    ->route('dh.show', $targetFolder)
                    ->with('status', 'The file is already in this folder.');
            }

            // Create a destination record while preserving the
            // existing record's date and description.
            $targetRecord = DhRecord::create([
                'folder_id' => $targetFolder->id,
                'doc_date' => $sourceRecord->doc_date,
                'description' => $sourceRecord->description,
            ]);

            // Move the existing attachment; do not copy the file.
            $lockedAttachment->update([
                'record_id' => $targetRecord->id,
            ]);

            return redirect()
                ->route('dh.show', $targetFolder)
                ->with('status', 'File moved successfully.');
        });
    }

    /** Move multiple attachments into one destination folder. */
    public function moveSelectedAttachments(Request $request)
    {
        $user = $request->user();

        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $data = $request->validate([
            'target_folder_id' => [
                'required',
                'integer',
                'exists:dh_folders,id',
            ],
            'attachment_ids' => [
                'required',
                'array',
                'min:1',
                'max:500',
            ],
            'attachment_ids.*' => [
                'required',
                'integer',
                'distinct',
            ],
        ]);

        $targetFolder = DhFolder::query()
            ->where('is_trashed', false)
            ->findOrFail($data['target_folder_id']);

        $ids = array_values(array_unique(
            array_map('intval', $data['attachment_ids'])
        ));

        $attachments = DhRecordAttachment::query()
            ->whereIn('id', $ids)
            ->where('is_trashed', false)
            ->get();

        if ($attachments->count() !== count($ids)) {
            return back()->withErrors([
                'attachment_ids' =>
                'One or more selected files no longer exist or are in the trash. Refresh the page and try again.',
            ]);
        }

        DB::transaction(function () use ($attachments, $targetFolder) {
            foreach ($attachments as $attachment) {
                $sourceRecord = DhRecord::findOrFail($attachment->record_id);

                $targetRecord = DhRecord::create([
                    'folder_id' => $targetFolder->id,
                    'doc_date' => $sourceRecord->doc_date,
                    'description' => $sourceRecord->description,
                ]);

                $attachment->update([
                    'record_id' => $targetRecord->id,
                ]);
            }
        });

        return back()->with(
            'status',
            count($ids) . ' files moved successfully.'
        );
    }

    public function generateAttachmentShareLink(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();
        if (!$user || (!$user->isAdmin() && !$user->isConsultant())) {
            abort(403);
        }

        if (!$attachment->share_token) {
            $attachment->update([
                'share_token' => Str::random(40),
            ]);
            $attachment->refresh();
        }

        return response()->json([
            'ok' => true,
            'share_url' => route('dh.attachments.download', $attachment) . '?token=' . $attachment->share_token,
        ]);
    }

    public function updateAttachmentDescription(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $data = $request->validate([
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $attachment->update([
            'description' => $data['description'] ?? null,
        ]);

        return response()->json([
            'ok' => true,
            'description' => $attachment->description,
        ]);
    }

    public function forceDeleteFolder(Request $request, DhFolder $folder)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        if (!$folder->is_trashed) {
            return back()->with('status', 'Only trashed folders can be permanently deleted.');
        }

        $this->forceDeleteFolderTree($folder);

        return back()->with('status', 'Folder permanently deleted.');
    }

    public function forceDeleteAttachment(Request $request, DhRecordAttachment $attachment)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        if (!$attachment->is_trashed) {
            return back()->with('status', 'Only trashed files can be permanently deleted.');
        }

        if ($attachment->file_path) {
            Storage::disk('public')->delete($attachment->file_path);
        }

        $record = $attachment->record;
        $attachment->delete();

        if ($record && $record->attachments()->count() === 0) {
            $record->delete();
        }

        return back()->with('status', 'File permanently deleted.');
    }

    protected function forceDeleteFolderTree(DhFolder $folder): void
    {
        $folder->load([
            'children',
            'records.attachments',
        ]);

        foreach ($folder->records as $record) {
            foreach ($record->attachments as $attachment) {
                if ($attachment->file_path) {
                    Storage::disk('public')->delete($attachment->file_path);
                }
                $attachment->delete();
            }

            $record->delete();
        }

        foreach ($folder->children as $child) {
            $this->forceDeleteFolderTree($child);
        }

        $folder->delete();
    }

    public function restoreSelectedTrash(Request $request)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $data = $request->validate([
            'folder_ids' => ['nullable', 'array'],
            'folder_ids.*' => ['integer', 'exists:dh_folders,id'],
            'attachment_ids' => ['nullable', 'array'],
            'attachment_ids.*' => ['integer', 'exists:dh_record_attachments,id'],
        ]);

        $folderIds = collect($data['folder_ids'] ?? [])->filter()->values();
        $attachmentIds = collect($data['attachment_ids'] ?? [])->filter()->values();

        if ($folderIds->isEmpty() && $attachmentIds->isEmpty()) {
            return back()->with('status', 'No trashed items selected.');
        }

        if ($folderIds->isNotEmpty()) {
            DhFolder::whereIn('id', $folderIds)
                ->where('is_trashed', true)
                ->get()
                ->each(function ($folder) {
                    $this->restoreFolderTree($folder);
                });
        }

        if ($attachmentIds->isNotEmpty()) {
            DhRecordAttachment::whereIn('id', $attachmentIds)
                ->where('is_trashed', true)
                ->update([
                    'is_trashed' => false,
                    'trashed_at' => null,
                    'trashed_by' => null,
                ]);
        }

        return back()->with('status', 'Selected trash items restored.');
    }

    public function forceDeleteSelectedTrash(Request $request)
    {
        $user = $request->user();
        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        $data = $request->validate([
            'folder_ids' => ['nullable', 'array'],
            'folder_ids.*' => ['integer', 'exists:dh_folders,id'],
            'attachment_ids' => ['nullable', 'array'],
            'attachment_ids.*' => ['integer', 'exists:dh_record_attachments,id'],
        ]);

        $folderIds = collect($data['folder_ids'] ?? [])->filter()->values();
        $attachmentIds = collect($data['attachment_ids'] ?? [])->filter()->values();

        if ($folderIds->isEmpty() && $attachmentIds->isEmpty()) {
            return back()->with('status', 'No trashed items selected.');
        }

        if ($folderIds->isNotEmpty()) {
            DhFolder::whereIn('id', $folderIds)
                ->where('is_trashed', true)
                ->get()
                ->each(function ($folder) {
                    $this->forceDeleteFolderTree($folder);
                });
        }

        if ($attachmentIds->isNotEmpty()) {
            DhRecordAttachment::whereIn('id', $attachmentIds)
                ->where('is_trashed', true)
                ->get()
                ->each(function ($attachment) {
                    if ($attachment->file_path) {
                        Storage::disk('public')->delete($attachment->file_path);
                    }

                    $record = $attachment->record;
                    $attachment->delete();

                    if ($record && $record->attachments()->count() === 0) {
                        $record->delete();
                    }
                });
        }

        return back()->with('status', 'Selected trash items permanently deleted.');
    }

    public function moveSubfolder(Request $request, DhFolder $folder)
    {
        $user = $request->user();

        if (!$user || !$user->isAdmin()) {
            abort(403);
        }

        // Root folders cannot be moved.
        if (is_null($folder->parent_id)) {
            return back()->with('status', 'Root folders cannot be moved.');
        }

        if ($folder->is_trashed) {
            return back()->with('status', 'A trashed folder cannot be moved.');
        }

        $data = $request->validate([
            'target_folder_id' => [
                'required',
                'integer',
                'exists:dh_folders,id',
            ],
        ]);

        $targetFolder = DhFolder::where('is_trashed', false)
            ->findOrFail($data['target_folder_id']);

        // Cannot move a folder into itself.
        if ($targetFolder->id === $folder->id) {
            return back()->with('status', 'A folder cannot be moved into itself.');
        }

        /*
     * Make sure the destination is not inside the folder
     * that we are moving.
     */
        $current = $targetFolder;

        while ($current) {

            if ($current->id === $folder->id) {
                return back()->with(
                    'status',
                    'A folder cannot be moved into one of its own descendants.'
                );
            }

            $current = $current->parent;
        }

        DB::transaction(function () use ($folder, $targetFolder) {
            $folder->update([
                'parent_id' => $targetFolder->id,
            ]);
        });

        return back()->with(
            'status',
            'Subfolder moved successfully.'
        );
    }

    /**
     * Add or remove a folder/file from the current user's Starred list.
     */
    public function toggleStarred(Request $request)
    {
        $data = $request->validate([
            'item_type' => ['required', 'in:folder,file'],
            'item_id'   => ['required', 'integer', 'min:1'],
        ]);

        $userId = Auth::id();
        $type = $data['item_type'];
        $itemId = (int) $data['item_id'];

        // Confirm the item exists and is not in Trash.
        if ($type === 'folder') {
            $exists = DhFolder::where('id', $itemId)
                ->where('is_trashed', false)
                ->exists();

            $item = DhFolder::find($itemId);
            $itemName = $item ? $item->folder_name : 'Folder';
        } else {
            $attachment = DhRecordAttachment::where('id', $itemId)
                ->where('is_trashed', false)
                ->first();

            $exists = (bool) $attachment;
            $itemName = $attachment
                ? ($attachment->original_name ?: 'File')
                : 'File';
        }

        if (!$exists) {
            return response()->json([
                'message' => 'This item is unavailable or has been moved to Trash.',
            ], 404);
        }

        $star = DhStarredItem::where('user_id', $userId)
            ->where('item_type', $type)
            ->where('item_id', $itemId)
            ->first();

        if ($star) {
            $star->delete();

            return response()->json([
                'starred' => false,
                'item_name' => $itemName,
                'message' => $itemName . ' removed from Starred',
            ]);
        }

        DhStarredItem::create([
            'user_id' => $userId,
            'item_type' => $type,
            'item_id' => $itemId,
        ]);

        return response()->json([
            'starred' => true,
            'item_name' => $itemName,
            'message' => $itemName . ' added to Starred',
        ]);
    }

    /**
     * Display the current user's Starred items.
     */
    public function starredIndex()
    {
        $stars = DhStarredItem::where('user_id', Auth::id())
            ->latest()
            ->get();

        $starredFolders = collect();
        $starredFiles = collect();

        foreach ($stars as $star) {
            if ($star->item_type === 'folder') {
                $folder = DhFolder::where('id', $star->item_id)
                    ->where('is_trashed', false)
                    ->first();

                if ($folder) {
                    $folder->starred_at = $star->created_at;
                    $starredFolders->push($folder);
                }
            } elseif ($star->item_type === 'file') {
                $file = DhRecordAttachment::with('record.folder')
                    ->where('id', $star->item_id)
                    ->where('is_trashed', false)
                    ->first();

                if ($file && $file->record) {
                    $file->starred_at = $star->created_at;
                    $starredFiles->push($file);
                }
            }
        }

        return view('admin.dh.starred', compact(
            'starredFolders',
            'starredFiles'
        ));
    }
    
    public function removeAllStarred(Request $request)
    {
        $user = $request->user();

        abort_unless($user, 401);

        // Remove only this user's Starred shortcuts.
        // Original folders and files are not deleted.
        $removedCount = DhStarredItem::where('user_id', $user->id)->delete();

        return redirect()
            ->route('dh.starred.index')
            ->with(
                'status',
                $removedCount > 0
                    ? 'All starred items have been removed.'
                    : 'You have no starred items to remove.'
            );
    }

    public function downloadAllStarred(Request $request)
    {
        $user = $request->user();

        abort_unless($user, 401);

        $starredItems = DhStarredItem::where('user_id', $user->id)
            ->whereIn('item_type', ['folder', 'file'])
            ->get(['item_type', 'item_id']);

        if ($starredItems->isEmpty()) {
            return redirect()
                ->route('dh.starred.index')
                ->with('status', 'There are no starred items to download.');
        }

        $folderIds = $starredItems
            ->where('item_type', 'folder')
            ->pluck('item_id')
            ->unique()
            ->values();

        // File starred item IDs refer to DhRecordAttachment IDs.
        $attachmentIds = $starredItems
            ->where('item_type', 'file')
            ->pluck('item_id')
            ->unique()
            ->values();

        $zipName = 'starred-files-' . now()->format('Ymd-His') . '.zip';

        $tempDir = storage_path('app/temp');

        if (!is_dir($tempDir) &&
            !mkdir($tempDir, 0755, true) &&
            !is_dir($tempDir)) {
            abort(500, 'Could not create temporary download directory.');
        }

        $zipPath = $tempDir . DIRECTORY_SEPARATOR . $zipName;

        $zip = new \ZipArchive();

        if ($zip->open($zipPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            abort(500, 'Could not create ZIP file.');
        }

        $addedAny = false;

        // Track attachment IDs to prevent including the same file twice.
        $addedAttachmentIds = [];

        // Create unique file paths inside the ZIP if filenames collide.
        $uniqueZipPath = function (string $path) use ($zip): string {
            $path = str_replace('\\', '/', $path);
            $directory = trim(dirname($path), '. /');
            $filename = basename($path);
            $extension = pathinfo($filename, PATHINFO_EXTENSION);
            $baseName = pathinfo($filename, PATHINFO_FILENAME);

            $candidate = $path;
            $counter = 1;

            while ($zip->locateName($candidate) !== false) {
                $newName = $baseName . ' (' . $counter++ . ')'
                    . ($extension !== '' ? '.' . $extension : '');

                $candidate = $directory !== ''
                    ? $directory . '/' . $newName
                    : $newName;
            }

            return $candidate;
        };

        // Add one attachment to the ZIP, preserving its folder path.
        $addAttachment = function (
            DhRecordAttachment $attachment,
            string $zipDirectory
        ) use (
            $zip,
            &$addedAny,
            &$addedAttachmentIds,
            $uniqueZipPath
        ): void {
            if (
                $attachment->is_trashed ||
                !$attachment->file_path ||
                isset($addedAttachmentIds[$attachment->id])
            ) {
                return;
            }

            $fullPath = Storage::disk('public')->path($attachment->file_path);

            if (!is_file($fullPath)) {
                return;
            }

            $originalName = $attachment->original_name ?: basename($fullPath);

            // Prevent directory names in the uploaded filename.
            $originalName = basename(str_replace('\\', '/', $originalName));

            $zipEntry = trim($zipDirectory, '/') . '/' . $originalName;
            $zipEntry = $uniqueZipPath($zipEntry);

            if ($zip->addFile($fullPath, $zipEntry)) {
                $addedAttachmentIds[$attachment->id] = true;
                $addedAny = true;
            }
        };

        // Add files from a starred folder and every nested subfolder.
        $addFolder = null;

        $addFolder = function (
            DhFolder $folder,
            string $zipDirectory
        ) use (
            &$addFolder,
            $addAttachment,
            $zip
        ): void {
            if ($folder->is_trashed) {
                return;
            }

            $folder->load([
                'records.attachments' => function ($query) {
                    $query->where('is_trashed', false)->orderBy('id');
                },
                'children' => function ($query) {
                    $query->where('is_trashed', false)
                        ->orderBy('folder_name');
                },
            ]);

            $zip->addEmptyDir($zipDirectory);

            foreach ($folder->records as $record) {
                foreach ($record->attachments as $attachment) {
                    $addAttachment($attachment, $zipDirectory);
                }
            }

            foreach ($folder->children as $childFolder) {
                $childName = Str::slug(
                    $childFolder->folder_name ?: ('folder-' . $childFolder->id)
                );

                // Include the ID so identically named folders stay separate.
                $childPath = $zipDirectory . '/'
                    . $childName . '-' . $childFolder->id;

                $addFolder($childFolder, $childPath);
            }
        };

        try {
            // First include files starred directly.
            $directAttachments = DhRecordAttachment::query()
                ->whereIn('id', $attachmentIds)
                ->where('is_trashed', false)
                ->orderBy('id')
                ->get();

            foreach ($directAttachments as $attachment) {
                $addAttachment($attachment, 'Starred Files');
            }

            // Then include all files inside each starred folder.
            $starredFolders = DhFolder::query()
                ->whereIn('id', $folderIds)
                ->where('is_trashed', false)
                ->orderBy('folder_name')
                ->get();

            foreach ($starredFolders as $folder) {
                $folderName = Str::slug(
                    $folder->folder_name ?: ('folder-' . $folder->id)
                );

                $zipFolderPath = $folderName . '-' . $folder->id;

                $addFolder($folder, $zipFolderPath);
            }

            $zip->close();

            if (!$addedAny) {
                @unlink($zipPath);

                return redirect()
                    ->route('dh.starred.index')
                    ->with('status', 'No available files were found to download.');
            }

            return response()
                ->download($zipPath, $zipName)
                ->deleteFileAfterSend(true);
        } catch (\Throwable $exception) {
            if ($zip->status === \ZipArchive::ER_OK) {
                $zip->close();
            }

            if (is_file($zipPath)) {
                @unlink($zipPath);
            }

            report($exception);

            abort(500, 'Could not prepare the Starred ZIP download.');
        }
    }
}
