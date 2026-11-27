
@extends('layouts.gts_app')

@section('title', 'Starred - Document Hub')

@push('head')
    <link rel="stylesheet" href="{{ asset('css/dh-starred.css') }}?v=1">
@endpush

@section('content')
@php
    $user = auth()->user();
    $isAdmin = $user && method_exists($user, 'isAdmin') && $user->isAdmin();

    $starredFolders = $starredFolders ?? collect();
    $starredFiles = $starredFiles ?? collect();
    $totalStarred = $starredFolders->count() + $starredFiles->count();
@endphp

<section id="dh-star-root" class="text-dec-none p-font py-8 px-4">
    <div class="max-w-7xl mx-auto font-plus space-y-5">

        {{-- Breadcrumb --}}
        <div class="flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
            <a href="{{ route('admin.dashboard') }}"
               class="font-semibold text-slate-700 no-underline hover:text-slate-900">
                <i class="fa-solid fa-arrow-left mr-2"></i>
                Back to dashboard
            </a>
            <span class="text-slate-300">/</span>
            <a href="{{ route('dh.index') }}"
               class="font-semibold text-slate-600 no-underline hover:text-slate-900">
                Document Hub
            </a>
            <span class="text-slate-300">/</span>
            <span class="font-semibold text-slate-700">Starred</span>
        </div>

        <div class="dh-drive-shell">

            {{-- Sidebar --}}
            <aside class="dh-glass rounded-3xl p-4 md:p-5">
                <div class="flex items-center gap-3 px-2 pb-4 border-b border-slate-200/80">
                    <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
                        <i class="fa-solid fa-folder-tree text-lg"></i>
                    </div>
                    <div>
                        <h1 class="text-base font-semibold text-slate-900">Document Hub</h1>
                        <p class="text-[11px] text-slate-500">Drive-style folder space</p>
                    </div>
                </div>

                <div class="mt-4 space-y-2">
                    @if($isAdmin)
                        <a href="{{ route('dh.index') }}"
                           class="dh-sidebar-link flex items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white no-underline hover:bg-sky-600">
                            <i class="fa-solid fa-folder-plus text-xs"></i>
                            Back to My Drive
                        </a>
                    @endif

                    <a href="{{ route('dh.index') }}"
                       class="dh-sidebar-link flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-3 text-[12px] font-semibold text-slate-700 no-underline transition-all">
                        <span class="inline-flex items-center gap-2">
                            <i class="fa-regular fa-folder-open"></i>
                            My Drive
                        </span>
                        <i class="fa-solid fa-chevron-right text-[10px]"></i>
                    </a>

                    <div class="dh-sidebar-link active flex items-center justify-between rounded-2xl border border-slate-200 px-3 py-3 text-[12px] font-semibold transition-all">
                        <span class="inline-flex items-center gap-2">
                            <i class="fa-solid fa-star"></i>
                            Starred
                        </span>
                        <span class="dh-star-sidebar-count rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
                            {{ $totalStarred }}
                        </span>
                    </div>

                    @if($isAdmin)
                        <a href="{{ route('dh.trash.index') }}"
                           class="dh-sidebar-link flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-3 text-[12px] font-semibold text-slate-700 no-underline transition-all">
                            <span class="inline-flex items-center gap-2">
                                <i class="fa-regular fa-trash-can"></i>
                                Trash
                            </span>
                            <i class="fa-solid fa-chevron-right text-[10px]"></i>
                        </a>
                    @endif
                </div>

                <div class="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 class="text-[12px] font-semibold text-slate-800">About Starred</h3>
                    <p class="mt-2 text-[11px] leading-5 text-slate-500">
                        Quickly access the folders and files you have saved.
                        Starring an item does not move it from its original location.
                    </p>
                </div>
            </aside>

            {{-- Main area --}}
            <div class="space-y-4">

                {{-- Toolbar --}}
                <div class="dh-glass dh-drive-topbar rounded-3xl px-4 py-4 md:px-5 md:py-5">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 class="text-xl font-bold tracking-tight text-slate-900">
                                <i class="fa-solid fa-star mr-2 text-amber-400"></i>
                                Starred
                            </h2>
                            <p class="mt-1 text-xs text-slate-500">
                                Your starred folders and files, all in one place.
                            </p>
                        </div>

                        <div class="flex flex-wrap items-center gap-2">
                            @if($totalStarred > 0)
                                {{-- Download all starred files as a ZIP --}}
                                <a href="{{ route('dh.starred.downloadAll') }}"
                                class="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-xs font-semibold text-white no-underline transition hover:bg-sky-700">
                                    <i class="fa-solid fa-download"></i>
                                    Download All
                                </a>

                                {{-- Remove only this user's starred shortcuts --}}
                                <form id="removeAllStarredForm"
                                    method="POST"
                                    action="{{ route('dh.starred.removeAll') }}">
                                    @csrf

                                    <button type="button"
                                            id="openRemoveAllStarredModal"
                                            class="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-3 text-xs font-semibold text-red-600 transition hover:border-red-300 hover:bg-red-50">
                                        <i class="fa-solid fa-trash-can"></i>
                                        Remove All
                                    </button>
                                </form>
                            @endif

                            <div class="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-2 text-[11px] font-medium text-slate-600">
                                <i class="fa-solid fa-star text-amber-500"></i>
                                <span id="dh-star-total">{{ $totalStarred }} item{{ $totalStarred === 1 ? '' : 's' }}</span>
                            </div>

                            <div class="dh-view-toggle-group inline-flex items-center gap-1 rounded-2xl p-1.5">
                                <button
                                    type="button"
                                    id="dh-star-grid-btn"
                                    class="dh-view-toggle-btn is-active inline-flex h-10 w-10 items-center justify-center rounded-xl"
                                    title="Grid view"
                                    aria-label="Grid view"
                                    aria-pressed="true">
                                    <i class="fa-solid fa-table-cells-large text-sm"></i>
                                </button>

                                <button
                                    type="button"
                                    id="dh-star-list-btn"
                                    class="dh-view-toggle-btn inline-flex h-10 w-10 items-center justify-center rounded-xl"
                                    title="List view"
                                    aria-label="List view"
                                    aria-pressed="false">
                                    <i class="fa-solid fa-list-ul text-sm"></i>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="mt-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                        <div class="relative w-full lg:max-w-md">
                            <input type="text" id="dh-star-search"
                                placeholder="Search starred folders and files..."
                                class="w-full rounded-2xl border border-slate-200 bg-white px-11 py-3 text-[12px] text-slate-700 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100">

                            <span class="absolute inset-y-0 left-4 flex items-center text-slate-400 text-xs">
                                <i class="fa-solid fa-magnifying-glass"></i>
                            </span>
                        </div>

                        <span class="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                            <i class="fa-solid fa-circle text-[8px] text-emerald-500"></i>
                            Starred items retain their original locations
                        </span>
                    </div>
                </div>

                {{-- Grid view --}}
                <div id="dh-star-grid" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                    @foreach($starredFolders as $folder)
                        <article class="dh-star-item dh-glass rounded-3xl p-4"
                            data-name="{{ strtolower($folder->folder_name) }}"
                            data-type="folder">

                            <div class="flex items-start justify-between gap-3">
                                <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
                                    <i class="fa-solid fa-folder text-2xl"></i>
                                </div>

                                <button type="button"
                                    data-dh-star-remove
                                    data-item-type="folder"
                                    data-item-id="{{ $folder->id }}"
                                    data-item-name="{{ $folder->folder_name }}"
                                    class="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-semibold text-amber-700 hover:bg-amber-100">
                                    <i class="fa-solid fa-star"></i>
                                    Remove from Starred
                                </button>
                            </div>

                            <h3 class="mt-4 break-words text-sm font-semibold text-slate-800">
                                {{ $folder->folder_name }}
                            </h3>

                            <p class="mt-2 text-[11px] text-slate-500">
                                Location: {{ $folder->parent?->folder_name ?? 'My Drive' }}
                            </p>

                            <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                                <span class="text-[11px] text-slate-400">Folder</span>
                                <a href="{{ route('dh.show', $folder) }}"
                                   class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 no-underline hover:bg-slate-50">
                                    Open folder <i class="fa-solid fa-arrow-up-right-from-square"></i>
                                </a>
                            </div>
                        </article>
                    @endforeach

                    @foreach($starredFiles as $file)
                        <article class="dh-star-item dh-glass rounded-3xl p-4"
                            data-name="{{ strtolower($file->original_name ?: 'File') }}"
                            data-type="file">

                            <div class="flex items-start justify-between gap-3">
                                <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-500">
                                    <i class="fa-regular fa-file-lines text-2xl"></i>
                                </div>

                                <button type="button"
                                    data-dh-star-remove
                                    data-item-type="file"
                                    data-item-id="{{ $file->id }}"
                                    data-item-name="{{ $file->original_name ?: 'File' }}"
                                    class="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-semibold text-amber-700 hover:bg-amber-100">
                                    <i class="fa-solid fa-star"></i>
                                    Remove from Starred
                                </button>
                            </div>

                            <h3 class="mt-4 break-words text-sm font-semibold text-slate-800">
                                {{ $file->original_name ?: 'File' }}
                            </h3>

                            <p class="mt-2 text-[11px] text-slate-500">
                                Location: {{ $file->record?->folder?->folder_name ?? 'My Drive' }}
                            </p>

                            <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                                <span class="text-[11px] text-slate-400">File</span>
                                @if($file->record?->folder)
                                    <a href="{{ route('dh.show', $file->record->folder) }}"
                                       class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 no-underline hover:bg-slate-50">
                                        Open location <i class="fa-solid fa-arrow-up-right-from-square"></i>
                                    </a>
                                @endif
                            </div>
                        </article>
                    @endforeach

                </div>

                {{-- List view --}}
                <div id="dh-star-list" class="hidden overflow-visible rounded-3xl border border-slate-200 bg-white shadow-sm">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th class="px-5 py-4">Name</th>
                                    <th class="px-5 py-4">Type</th>
                                    <th class="px-5 py-4">Location</th>
                                    <th class="px-5 py-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody id="dh-star-list-body">

                                @foreach($starredFolders as $folder)
                                    <tr class="dh-star-item border-t border-slate-100"
                                        data-name="{{ strtolower($folder->folder_name) }}"
                                        data-type="folder">
                                        <td class="px-5 py-4">
                                            <span class="inline-flex items-center gap-3 font-semibold text-slate-800">
                                                <i class="fa-solid fa-folder text-amber-400 text-lg"></i>
                                                {{ $folder->folder_name }}
                                            </span>
                                        </td>
                                        <td class="px-5 py-4 text-slate-500">Folder</td>
                                        <td class="px-5 py-4 text-slate-500">
                                            {{ $folder->parent?->folder_name ?? 'My Drive' }}
                                        </td>
                                        <td class="px-5 py-4 text-right">
                                            <div class="inline-flex items-center justify-end gap-2">
                                                <a href="{{ route('dh.show', $folder) }}"
                                                class="inline-flex rounded-xl border border-slate-200 px-3 py-2 font-semibold text-slate-700 no-underline hover:bg-slate-50">
                                                    Open
                                                </a>

                                                <button type="button"
                                                    data-dh-star-remove
                                                    data-item-type="folder"
                                                    data-item-id="{{ $folder->id }}"
                                                    data-item-name="{{ $folder->folder_name }}"
                                                    class="inline-flex rounded-xl border border-amber-200 px-3 py-2 font-semibold text-amber-700 hover:bg-amber-50">
                                                    Remove
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                @endforeach

                                @foreach($starredFiles as $file)
                                    <tr class="dh-star-item border-t border-slate-100"
                                        data-name="{{ strtolower($file->original_name ?: 'File') }}"
                                        data-type="file">
                                        <td class="px-5 py-4">
                                            <span class="inline-flex items-center gap-3 font-semibold text-slate-800">
                                                <i class="fa-regular fa-file-lines text-sky-500 text-lg"></i>
                                                {{ $file->original_name ?: 'File' }}
                                            </span>
                                        </td>
                                        <td class="px-5 py-4 text-slate-500">File</td>
                                        <td class="px-5 py-4 text-slate-500">
                                            {{ $file->record?->folder?->folder_name ?? 'My Drive' }}
                                        </td>
                                        <td class="px-5 py-4 text-right">
                                            <div class="inline-flex items-center justify-end gap-2">
                                                @if($file->record?->folder)
                                                    <a href="{{ route('dh.show', $file->record->folder) }}"
                                                    class="inline-flex rounded-xl border border-slate-200 px-3 py-2 font-semibold text-slate-700 no-underline hover:bg-slate-50">
                                                        Open location
                                                    </a>
                                                @endif

                                                <button type="button"
                                                    data-dh-star-remove
                                                    data-item-type="file"
                                                    data-item-id="{{ $file->id }}"
                                                    data-item-name="{{ $file->original_name ?: 'File' }}"
                                                    class="inline-flex rounded-xl border border-amber-200 px-3 py-2 font-semibold text-amber-700 hover:bg-amber-50">
                                                    Remove
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                @endforeach

                            </tbody>
                        </table>
                    </div>
                </div>

                {{-- Empty state --}}
                <div id="dh-star-empty" class="{{ $totalStarred ? 'hidden' : '' }} rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <i class="fa-regular fa-star text-4xl text-slate-300"></i>
                    <h3 class="mt-4 text-lg font-semibold text-slate-800">Nothing starred yet</h3>
                    <p class="mt-2 text-sm text-slate-500">
                        Use an item's three-dot menu and choose Add to Starred.
                    </p>
                    <a href="{{ route('dh.index') }}"
                       class="mt-5 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white no-underline hover:bg-slate-700">
                        Browse Document Hub
                    </a>
                </div>

                <div id="dh-star-no-results" class="hidden rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                    No starred items match your search.
                </div>
            </div>
        </div>
    </div>

    {{-- Starred notification panel --}}
    <div id="dh-star-toast"
        role="status"
        aria-live="polite"
        class="fixed bottom-6 right-6 z-[99999] hidden w-[min(400px,calc(100vw-32px))]
                rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl">

        <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
                <h3 class="text-sm font-semibold text-slate-900">
                    Starred updated
                </h3>
                <p id="dh-star-toast-message"
                class="mt-1 break-words text-xs text-slate-500"></p>
            </div>

            <button type="button"
                    id="dh-star-toast-close"
                    aria-label="Close notification"
                    class="inline-flex h-8 w-8 shrink-0 items-center justify-center
                        rounded-full border border-slate-200 bg-white
                        text-slate-500 hover:bg-slate-50">
                <i class="fa-solid fa-xmark text-xs"></i>
            </button>
        </div>
    </div>
</section>

{{-- Remove All Starred Confirmation Modal --}}
<div id="removeAllStarredModal"
     class="fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm"
     role="dialog"
     aria-modal="true"
     aria-labelledby="removeAllStarredTitle">

    <div id="removeAllStarredModalPanel"
         class="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">

        <div class="flex items-start gap-4 p-6">
            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <i class="fa-solid fa-trash-can text-xl"></i>
            </div>

            <div class="min-w-0 flex-1">
                <h3 id="removeAllStarredTitle"
                    class="text-lg font-bold text-slate-900">
                    Remove all starred items?
                </h3>

                <p class="mt-2 text-sm leading-6 text-slate-600">
                    This will remove every item from your Starred list.
                    Your original folders and files will not be deleted.
                </p>
            </div>

            <button type="button"
                    id="closeRemoveAllStarredModal"
                    class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Close confirmation">
                <i class="fa-solid fa-xmark text-lg"></i>
            </button>
        </div>

        <div class="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
            <button type="button"
                    id="cancelRemoveAllStarred"
                    class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">
                Cancel
            </button>

            <button type="button"
                    id="confirmRemoveAllStarred"
                    class="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700">
                <i class="fa-solid fa-trash-can"></i>
                Yes, Remove All
            </button>
        </div>
    </div>
</div>

<script>
$(document).ready(function () {
    const $grid = $('#dh-star-grid');
    const $list = $('#dh-star-list');
    const $gridBtn = $('#dh-star-grid-btn');
    const $listBtn = $('#dh-star-list-btn');
    const $search = $('#dh-star-search');
    const $empty = $('#dh-star-empty');
    const $noResults = $('#dh-star-no-results');

    const starToggleUrl = @json(route('dh.starred.toggle'));
    const csrfToken = $('meta[name="csrf-token"]').attr('content') || '';

    const $modal = $('#removeAllStarredModal');
    const $openButton = $('#openRemoveAllStarredModal');
    const $closeButton = $('#closeRemoveAllStarredModal');
    const $cancelButton = $('#cancelRemoveAllStarred');
    const $confirmButton = $('#confirmRemoveAllStarred');
    const $form = $('#removeAllStarredForm');

    // Open the confirmation modal
    $openButton.on('click', function () {
        $modal.removeClass('hidden').addClass('flex');
        $('body').css('overflow', 'hidden');

        $cancelButton.trigger('focus');
    });

    // Close the modal
    function closeRemoveAllModal() {
        $modal.removeClass('flex').addClass('hidden');
        $('body').css('overflow', '');

        $openButton.trigger('focus');
    }

    // Close using the close and cancel buttons
    $closeButton.on('click', closeRemoveAllModal);
    $cancelButton.on('click', closeRemoveAllModal);

    // Close when clicking outside the modal panel
    $modal.on('click', function (event) {
        if ($(event.target).is($modal)) {
            closeRemoveAllModal();
        }
    });

    // Close when pressing Escape
    $(document).on('keydown.removeAllStarredModal', function (event) {
        if (
            event.key === 'Escape' &&
            !$modal.hasClass('hidden')
        ) {
            closeRemoveAllModal();
        }
    });

    // Submit the existing Laravel form
    $confirmButton.on('click', function () {
        if (!$form.length) {
            return;
        }

        $confirmButton
            .prop('disabled', true)
            .html(
                '<i class="fa-solid fa-spinner fa-spin"></i> Removing...'
            );

        // Use the native form submission to avoid recursive submit handlers
        $form[0].submit();
    });

    // Switch between Grid and List views.
    function setView(view) {
        const isGrid = view === 'grid';

        $grid.toggleClass('hidden', !isGrid);
        $list.toggleClass('hidden', isGrid);

        $gridBtn.toggleClass('is-active', isGrid);
        $listBtn.toggleClass('is-active', !isGrid);
    }

    $gridBtn.on('click', function () {
        setView('grid');
    });

    $listBtn.on('click', function () {
        setView('list');
    });

    // Update the empty state, search results, and item counts.
    function refreshStarredPage() {
        const term = ($search.val() || '').trim().toLowerCase();
        let visibleItems = 0;

        // Search both grid cards and list rows.
        $('.dh-star-item').each(function () {
            const $item = $(this);
            const name = String($item.data('name') || '').toLowerCase();
            const matches = name.includes(term);

            $item.toggleClass('hidden', !matches);

            if (matches) {
                visibleItems++;
            }
        });

        // Count actual items from the grid only, avoiding duplicate counts
        // because Grid and List contain the same starred items.
        const total = $grid.find('.dh-star-item').length;

        // Update the toolbar and sidebar counts.
        $('#dh-star-total').text(
            total + (total === 1 ? ' item' : ' items')
        );

        $('.dh-star-sidebar-count').text(total);

        // Show the empty state only when no starred items remain.
        $empty.toggleClass('hidden', total !== 0);

        // Show the no-results message only when a search has no matches.
        $noResults.toggleClass(
            'hidden',
            !term || visibleItems !== 0 || total === 0
        );

        // Preserve the selected view.
        setView($listBtn.hasClass('is-active') ? 'list' : 'grid');
    }

    $search.on('input', refreshStarredPage);

    // Remove a folder or file from Starred.
    $(document).on('click', '[data-dh-star-remove]', function (event) {
        event.preventDefault();

        const $button = $(this);

        // Prevent duplicate requests from repeated clicks.
        if ($button.data('busy')) {
            return;
        }

        const itemType = String($button.attr('data-item-type') || '');
        const itemId = String($button.attr('data-item-id') || '');
        const itemName = $button.attr('data-item-name') || 'Item';

        if (!['folder', 'file'].includes(itemType) || !itemId) {
            showStarToast('Invalid starred item.');
            return;
        }

        $button.data('busy', true).prop('disabled', true);

        $.ajax({
            url: starToggleUrl,
            type: 'POST',
            dataType: 'json',
            headers: {
                'X-CSRF-TOKEN': csrfToken,
                'Accept': 'application/json'
            },
            data: {
                item_type: itemType,
                item_id: itemId
            }
        })
        .done(function (result) {
            // The toggle endpoint must confirm that the item is no longer starred.
            if (!result || result.starred !== false) {
                showStarToast(
                    (result && result.message) ||
                    'Could not remove item from Starred.'
                );
                $button.data('busy', false).prop('disabled', false);
                return;
            }

            // Remove the matching item from both Grid and List views.
            $('.dh-star-item').each(function () {
                const $item = $(this);
                const $removeButton = $item.find('[data-dh-star-remove]').first();

                const rowType = String($removeButton.attr('data-item-type') || '');
                const rowId = String($removeButton.attr('data-item-id') || '');

                if (rowType === itemType && rowId === itemId) {
                    $item.remove();
                }
            });

            refreshStarredPage();

            showStarToast(
                result.message || (itemName + ' removed from Starred.')
            );
        })
        .fail(function (xhr) {
            let message = 'Failed to remove item from Starred. Please try again.';

            if (xhr.responseJSON && xhr.responseJSON.message) {
                message = xhr.responseJSON.message;
            }

            console.error('Remove from Starred failed:', xhr.responseText);
            showStarToast(message);

            $button.data('busy', false).prop('disabled', false);
        });
    });

    // Use the existing toast if your page has a shared toast function.
    // Otherwise, use the toast panel already present in starred.blade.php.
    function showStarToast(message) {
        if (typeof window.dhShowToast === 'function') {
            window.dhShowToast(message);
            return;
        }

        const $toast = $('#dh-star-toast');
        const $toastMessage = $('#dh-star-toast-message');

        if ($toast.length && $toastMessage.length) {
            $toastMessage.text(message);
            $toast.removeClass('hidden');

            if (showStarToast.timer) {
                clearTimeout(showStarToast.timer);
            }

            showStarToast.timer = setTimeout(function () {
                $toast.addClass('hidden');
            }, 3500);
        } else {
            console.log(message);
        }
    }

    // Close the notification panel.
    $('#dh-star-toast-close').on('click', function () {
        $('#dh-star-toast').addClass('hidden');
    });

    // Initialize the page.
    refreshStarredPage();
});
</script>
@endsection
