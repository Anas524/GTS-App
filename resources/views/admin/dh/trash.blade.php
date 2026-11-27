
@extends('layouts.gts_app')

@section('title', 'Document Hub - Trash')

@section('content')
@php
    $user = auth()->user();
    $isAdmin = $user && method_exists($user, 'isAdmin') && $user->isAdmin();
    $isConsultant = $user && method_exists($user, 'isConsultant') && $user->isConsultant();

    $folders = $folders ?? collect();
    $attachments = $attachments ?? collect();

    $totalTrashFolders = $folders->count();
    $totalTrashFiles = $attachments->count();
    $totalTrashItems = $totalTrashFolders + $totalTrashFiles;
@endphp

<style>
    .dh-trash-shell {
        display: grid;
        grid-template-columns: 280px minmax(0, 1fr);
        gap: 1.25rem;
        align-items: start;
    }

    .dh-trash-shell > aside {
        position: -webkit-sticky;
        position: sticky;
        top: 24px;
        align-self: start;
        max-height: calc(100vh - 48px);
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: #cbd5e1 transparent;
    }

    .dh-glass {
        background: rgba(255, 255, 255, .92);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(226, 232, 240, .9);
        box-shadow: 0 10px 35px rgba(15, 23, 42, .06);
    }

    .dh-sidebar-link.active,
    .dh-sidebar-link:hover {
        background: linear-gradient(135deg, #0ea5e9, #0284c7);
        color: #fff;
        border-color: transparent;
    }

    .dh-trash-card {
        position: relative;
        min-width: 0;
        cursor: pointer;
        transition: border-color .18s ease, box-shadow .18s ease,
                    background .18s ease, transform .18s ease;
    }

    .dh-trash-card:hover {
        transform: translateY(-2px);
        border-color: #7dd3fc;
        box-shadow: 0 10px 25px rgba(15, 23, 42, .07);
    }

    .dh-trash-card.is-selected {
        border-color: #38bdf8 !important;
        background: linear-gradient(180deg, #fff 0%, #f0f9ff 100%) !important;
        box-shadow: 0 0 0 3px rgba(56, 189, 248, .14);
    }

    .dh-trash-card:focus-visible {
        outline: 3px solid rgba(14, 165, 233, .45);
        outline-offset: 3px;
    }

    .dh-trash-card .dh-trash-icon {
        transition: transform .18s ease;
    }

    .dh-trash-card:hover .dh-trash-icon {
        transform: scale(1.05);
    }

    /* Premium Trash action controls */
    #dh-trash-select-all,
    #dh-trash-restore-selected,
    #dh-trash-delete-selected {
        white-space: nowrap;
    }

    #dh-trash-bulk-bar > div:last-child {
        display: flex;
        flex-wrap: wrap;
        gap: 0.625rem;
    }

    #dh-trash-bulk-bar button {
        transition:
            transform 0.2s ease,
            box-shadow 0.2s ease,
            background-color 0.2s ease;
    }
    
    /* Trash page spacing and responsive sizing */
    #dh-trash-root,
    #dh-trash-root *,
    #dh-trash-root *::before,
    #dh-trash-root *::after {
        box-sizing: border-box;
    }

    #dh-trash-root {
        width: 100%;
        max-width: 100%;
    }

    #dh-trash-root .dh-trash-shell,
    #dh-trash-root .dh-trash-shell > aside,
    #dh-trash-root .dh-trash-shell > main {
        min-width: 0;
    }

    #dh-trash-root .dh-trash-shell > main {
        width: 100%;
    }

    /* Breadcrumb pill */
    .dh-trash-breadcrumb {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 9px;
        width: fit-content;
        max-width: 100%;
        margin-bottom: 18px;
        padding: 9px 14px;
        border: 1px solid rgba(226, 232, 240, .9);
        border-radius: 999px;
        background: rgba(255, 255, 255, .85);
        box-shadow: 0 5px 18px rgba(15, 23, 42, .04);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
    }

    .dh-trash-breadcrumb a {
        color: #64748b;
        text-decoration: none;
        transition: color .2s ease;
    }

    .dh-trash-breadcrumb a:hover {
        color: #0284c7;
    }

    /* Shared premium Grid / List toggle */
    .dh-view-toggle-group {
        flex-shrink: 0;
        border: 1px solid #e2e8f0;
        background: #f1f5f9;
        box-shadow: inset 0 1px 2px rgba(15, 23, 42, .035);
    }

    .dh-view-toggle-btn {
        width: 40px;
        height: 40px;
        border: 1px solid transparent;
        border-radius: 12px;
        background: transparent;
        color: #64748b;
        transition: background .2s ease, color .2s ease,
                    border-color .2s ease, box-shadow .2s ease;
    }

    .dh-view-toggle-btn:hover {
        background: #fff;
        color: #0369a1;
    }

    .dh-view-toggle-btn.is-active {
        border-color: #e2e8f0;
        background: #fff;
        color: #0369a1;
        box-shadow: 0 2px 6px rgba(15, 23, 42, .08);
    }

    .dh-view-toggle-btn:focus-visible {
        outline: 2px solid #38bdf8;
        outline-offset: 2px;
    }

    /* List view: reuse the existing folder/file cards */
    #dh-trash-root.is-list-view .dh-trash-items-grid {
        grid-template-columns: minmax(0, 1fr) !important;
    }

    #dh-trash-root.is-list-view .dh-trash-card {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        border-radius: 18px;
        padding: 18px;
    }

    #dh-trash-root.is-list-view .dh-trash-card > .flex.items-start.gap-3 {
        align-items: center;
    }

    #dh-trash-root.is-list-view .dh-trash-card .dh-trash-icon {
        width: 44px;
        height: 44px;
    }

    #dh-trash-root.is-list-view .dh-trash-card > .mt-5.grid.grid-cols-2 {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    #dh-trash-root.is-list-view .dh-trash-card > .mt-5.flex,
    #dh-trash-root.is-list-view .dh-trash-card > .mt-5.space-y-2 {
        margin-top: 14px;
    }

    @media (max-width: 1023px) {
        #dh-trash-root .dh-trash-shell {
            grid-template-columns: minmax(0, 1fr);
        }
    }

    @media (max-width: 640px) {
        #dh-trash-root {
            padding-left: 12px;
            padding-right: 12px;
        }

        .dh-trash-breadcrumb {
            width: 100%;
            gap: 6px;
            padding: 9px 11px;
            border-radius: 15px;
        }

        #dh-trash-root .dh-trash-shell {
            gap: 16px;
        }

        #dh-trash-root.is-list-view .dh-trash-card {
            padding: 14px;
        }
    }
    
    @media (max-width: 640px) {
        #dh-trash-bulk-bar > div:last-child {
            display: grid;
            grid-template-columns: 1fr;
            width: 100%;
        }

        #dh-trash-bulk-bar > div:last-child button {
            width: 100%;
        }
    }

    @media (max-width: 1023px) {
        .dh-trash-shell {
            grid-template-columns: 1fr;
        }

        .dh-trash-shell > aside {
            position: static;
            top: auto;
            max-height: none;
            overflow: visible;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .dh-trash-breadcrumb a,
        .dh-view-toggle-btn {
            transition: none;
        }
    }
</style>

<section id="dh-trash-root" class="p-font min-h-screen w-full min-w-0 px-4 py-8">
    <div class="mx-auto w-full max-w-7xl min-w-0">

        <div class="dh-trash-shell">

            {{-- Document Hub sidebar --}}
            <aside class="dh-glass rounded-3xl p-5">
                <a href="{{ route('dh.index') }}"
                   class="mb-6 flex items-center gap-3 no-underline">
                    <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
                        <i class="fa-solid fa-folder-tree text-xl"></i>
                    </div>
                    <div>
                        <h2 class="text-base font-bold text-slate-900">Document Hub</h2>
                        <p class="mt-1 text-[11px] text-slate-500">Your document workspace</p>
                    </div>
                </a>

                <p class="mb-3 px-2 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">
                    Workspace
                </p>

                <nav class="space-y-2">
                    <a href="{{ route('dh.index') }}"
                       class="dh-sidebar-link flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs font-semibold text-slate-700 transition no-underline">
                        <span class="flex items-center gap-3">
                            <i class="fa-solid fa-hard-drive w-4 text-center"></i>
                            My Drive
                        </span>
                        <i class="fa-solid fa-chevron-right text-[10px] opacity-50"></i>
                    </a>

                    @if(\Illuminate\Support\Facades\Route::has('dh.starred.index'))
                        <a href="{{ route('dh.starred.index') }}"
                           class="dh-sidebar-link flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs font-semibold text-slate-700 transition no-underline">
                            <span class="flex items-center gap-3">
                                <i class="fa-solid fa-star w-4 text-center"></i>
                                Starred
                            </span>
                            <i class="fa-solid fa-chevron-right text-[10px] opacity-50"></i>
                        </a>
                    @endif

                    @if($isAdmin)
                        <a href="{{ route('dh.trash.index') }}"
                           aria-current="page"
                           class="dh-sidebar-link active flex items-center justify-between rounded-2xl border border-slate-200 px-3 py-3 text-xs font-semibold transition no-underline">
                            <span class="flex items-center gap-3">
                                <i class="fa-regular fa-trash-can w-4 text-center"></i>
                                Trash
                            </span>
                            <span class="rounded-full bg-white/20 px-2 py-1 text-[10px]">
                                {{ $totalTrashItems }}
                            </span>
                        </a>
                    @endif
                </nav>

                <div class="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 class="flex items-center gap-2 text-xs font-bold text-slate-800">
                        <i class="fa-solid fa-chart-simple text-sky-500"></i>
                        Trash overview
                    </h3>

                    <div class="mt-4 space-y-3">
                        <div class="flex items-center justify-between text-xs">
                            <span class="flex items-center gap-2 text-slate-500">
                                <i class="fa-regular fa-folder text-rose-400"></i>
                                Folders
                            </span>
                            <span class="font-bold text-slate-800">{{ $totalTrashFolders }}</span>
                        </div>

                        <div class="flex items-center justify-between text-xs">
                            <span class="flex items-center gap-2 text-slate-500">
                                <i class="fa-regular fa-file-lines text-amber-500"></i>
                                Files
                            </span>
                            <span class="font-bold text-slate-800">{{ $totalTrashFiles }}</span>
                        </div>

                        <div class="border-t border-slate-200 pt-3">
                            <div class="flex items-center justify-between text-xs">
                                <span class="font-semibold text-slate-600">Total items</span>
                                <span class="font-bold text-slate-900">{{ $totalTrashItems }}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mt-4 rounded-2xl border border-amber-100 bg-amber-50 p-4">
                    <h3 class="flex items-center gap-2 text-xs font-bold text-amber-900">
                        <i class="fa-solid fa-shield-halved"></i>
                        Important
                    </h3>
                    <p class="mt-2 text-[11px] leading-5 text-amber-800">
                        Restoring returns items to the workspace. Permanently deleted items cannot be recovered.
                    </p>
                </div>
            </aside>

            {{-- Main content --}}
            <main class="min-w-0 space-y-5">

                {{-- Page header --}}
                <div class="dh-glass rounded-3xl p-5 md:p-6">
                    <div class="flex flex-col justify-between gap-5 xl:flex-row xl:items-center">
                        <div>
                            <div class="dh-trash-breadcrumb">
                                <a href="{{ route('dh.index') }}"
                                class="inline-flex items-center gap-2 rounded-full px-2 py-1 font-semibold text-slate-600 no-underline transition hover:bg-slate-100 hover:text-slate-900">
                                    <i class="fa-solid fa-house text-[11px]"></i>
                                    Document Hub
                                </a>

                                <i class="fa-solid fa-chevron-right text-[9px] text-slate-300"></i>

                                <span class="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1.5 font-semibold text-rose-700">
                                    <i class="fa-regular fa-trash-can text-[11px]"></i>
                                    Trash
                                </span>
                            </div>

                            <div class="flex items-center gap-3">
                                <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                                    <i class="fa-regular fa-trash-can text-xl"></i>
                                </div>
                                <div>
                                    <h1 class="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
                                        Trash
                                    </h1>
                                    <p class="mt-1 text-xs text-slate-500 md:text-sm">
                                        Restore folders and files or permanently remove unwanted items.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-2">
                            <span class="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                                <i class="fa-regular fa-folder"></i>
                                {{ $totalTrashFolders }} folders
                            </span>

                            <span class="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
                                <i class="fa-regular fa-file-lines"></i>
                                {{ $totalTrashFiles }} files
                            </span>

                            <button type="button"
                                    id="dh-trash-select-all"
                                    class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200 bg-gradient-to-b from-white to-sky-50 px-4 py-2.5 text-xs font-bold text-sky-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-50">
                                <i class="fa-regular fa-square-check"></i>
                                Select All
                            </button>

                            <div class="dh-view-toggle-group inline-flex items-center gap-1 rounded-2xl p-1.5"
                                role="group"
                                aria-label="Trash layout">

                                <button
                                    type="button"
                                    id="dh-trash-grid-btn"
                                    class="dh-view-toggle-btn is-active inline-flex h-10 w-10 items-center justify-center rounded-xl"
                                    title="Grid view"
                                    aria-label="Grid view"
                                    aria-pressed="true">
                                    <i class="fa-solid fa-table-cells-large text-sm"></i>
                                </button>

                                <button
                                    type="button"
                                    id="dh-trash-list-btn"
                                    class="dh-view-toggle-btn inline-flex h-10 w-10 items-center justify-center rounded-xl"
                                    title="List view"
                                    aria-label="List view"
                                    aria-pressed="false">
                                    <i class="fa-solid fa-list-ul text-sm"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {{-- Bulk action form --}}
                <form id="dh-trash-bulk-form" method="POST" class="space-y-4">
                    @csrf

                    <div id="dh-trash-folder-inputs" class="hidden"></div>
                    <div id="dh-trash-attachment-inputs" class="hidden"></div>

                    <div id="dh-trash-bulk-bar"
                        class="hidden flex-col items-stretch justify-between gap-4 rounded-3xl border border-sky-100 bg-gradient-to-br from-white via-white to-sky-50/70 p-4 shadow-lg shadow-slate-200/40 sm:flex-row sm:items-center sm:p-5">
                        <div class="flex items-center gap-3">
                            <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <i class="fa-solid fa-check-double"></i>
                            </div>
                            <div>
                                <p class="text-sm font-bold text-slate-800">
                                    <span id="dh-trash-selected-count">0</span> selected
                                </p>
                                <p class="mt-1 text-[11px] text-slate-500">
                                    Choose an action for the selected items.
                                </p>
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-2">
                            <button type="button"
                                    id="dh-trash-restore-selected"
                                    class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/15 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-700 hover:bg-emerald-700 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-50">
                                <i class="fa-solid fa-rotate-left"></i>
                                Restore Selected
                            </button>

                            <button type="button"
                                    id="dh-trash-delete-selected"
                                    class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-600 bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-rose-600/15 transition duration-200 hover:-translate-y-0.5 hover:border-rose-700 hover:bg-rose-700 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-50">
                                <i class="fa-solid fa-trash"></i>
                                Delete Selected
                            </button>
                        </div>
                    </div>
                </form>

                @if($totalTrashItems > 0)

                    {{-- Trashed folders --}}
                    @if($folders->count())
                        <section class="space-y-4">
                            <div class="flex items-end justify-between gap-3">
                                <div>
                                    <h2 class="text-lg font-bold text-slate-900">Trashed Folders</h2>
                                    <p class="mt-1 text-xs text-slate-500">
                                        Folders moved out of your active workspace.
                                    </p>
                                </div>
                                <span class="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                                    {{ $folders->count() }} items
                                </span>
                            </div>

                            <div class="dh-trash-items-grid grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                                @foreach($folders as $folder)
                                    @php
                                        $records = $folder->records ?? collect();
                                        $fileCount = $records->sum(
                                            fn($record) => $record->attachments
                                                ? $record->attachments->count()
                                                : 0
                                        );
                                        $subfolderCount = $folder->children
                                            ? $folder->children->count()
                                            : 0;
                                        $isSubfolder = !is_null($folder->parent_id);
                                    @endphp

                                    <article class="dh-trash-card rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                                             data-trash-type="folder"
                                             data-trash-id="{{ $folder->id }}"
                                             tabindex="0"
                                             role="button"
                                             aria-pressed="false"
                                             aria-label="Select folder {{ $folder->folder_name }}">

                                        <div class="flex items-start gap-3">
                                            <div class="dh-trash-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                                                <i class="fa-regular fa-folder-closed text-xl"></i>
                                            </div>

                                            <div class="min-w-0 flex-1">
                                                <h3 class="break-words text-sm font-bold text-slate-900">
                                                    {{ $folder->folder_name }}
                                                </h3>
                                                <p class="mt-1 text-[11px] text-slate-500">
                                                    Folder ID: {{ $folder->id }}
                                                </p>
                                                <p class="mt-1 text-[11px] text-slate-500">
                                                    {{ $isSubfolder ? 'Subfolder' : 'Root folder' }}
                                                    @if($isSubfolder && $folder->parent)
                                                        · Parent: {{ $folder->parent->folder_name }}
                                                    @endif
                                                </p>
                                            </div>

                                            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-transparent transition dh-trash-select-indicator">
                                                <i class="fa-solid fa-check text-[10px]"></i>
                                            </span>
                                        </div>

                                        <div class="mt-5 grid grid-cols-2 gap-2">
                                            <div class="rounded-xl bg-slate-50 p-3">
                                                <p class="text-[10px] text-slate-500">Files</p>
                                                <p class="mt-1 text-sm font-bold text-slate-800">{{ $fileCount }}</p>
                                            </div>
                                            <div class="rounded-xl bg-slate-50 p-3">
                                                <p class="text-[10px] text-slate-500">Subfolders</p>
                                                <p class="mt-1 text-sm font-bold text-slate-800">{{ $subfolderCount }}</p>
                                            </div>
                                        </div>

                                        <div class="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
                                            <i class="fa-regular fa-clock"></i>
                                            Trashed:
                                            {{ optional($folder->trashed_at)->format('d M Y, h:i A') ?: '—' }}
                                        </div>

                                        <div class="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                                            <form method="POST" action="{{ route('dh.folders.restore', $folder) }}">
                                                @csrf
                                                @method('PATCH')
                                                <button type="submit"
                                                        class="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[11px] font-bold text-emerald-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-100 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-emerald-100">
                                                    <i class="fa-solid fa-rotate-left"></i>
                                                    Restore
                                                </button>
                                            </form>

                                            <form method="POST"
                                                  action="{{ route('dh.folders.forceDelete', $folder) }}"
                                                  class="dh-trash-individual-delete"
                                                  data-confirm-message="Permanently delete this folder and all its contents? This cannot be undone.">
                                                @csrf
                                                @method('DELETE')
                                                <button type="submit"
                                                        class="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-bold text-rose-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-100 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-rose-100">
                                                    <i class="fa-solid fa-trash"></i>
                                                    Delete permanently
                                                </button>
                                            </form>
                                        </div>
                                    </article>
                                @endforeach
                            </div>
                        </section>
                    @endif

                    {{-- Trashed files --}}
                    @if($attachments->count())
                        <section class="space-y-4">
                            <div class="flex items-end justify-between gap-3">
                                <div>
                                    <h2 class="text-lg font-bold text-slate-900">Trashed Files</h2>
                                    <p class="mt-1 text-xs text-slate-500">
                                        Individual files removed from folder pages.
                                    </p>
                                </div>
                                <span class="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                                    {{ $attachments->count() }} items
                                </span>
                            </div>

                            <div class="dh-trash-items-grid grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                                @foreach($attachments as $attachment)
                                    @php
                                        $folder = optional(optional($attachment->record)->folder);
                                        $isImage = str_starts_with((string) $attachment->mime, 'image/');
                                        $sizeKb = $attachment->size
                                            ? round($attachment->size / 1024, 1)
                                            : null;
                                    @endphp

                                    <article class="dh-trash-card rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                                             data-trash-type="attachment"
                                             data-trash-id="{{ $attachment->id }}"
                                             tabindex="0"
                                             role="button"
                                             aria-pressed="false"
                                             aria-label="Select file {{ $attachment->original_name ?: 'Attachment '.$attachment->id }}">

                                        <div class="flex items-start gap-3">
                                            <div class="dh-trash-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
                                                <i class="fa-regular {{ $isImage ? 'fa-image' : 'fa-file-lines' }} text-xl"></i>
                                            </div>

                                            <div class="min-w-0 flex-1">
                                                <h3 class="break-words text-sm font-bold text-slate-900">
                                                    {{ $attachment->original_name ?: 'Attachment '.$attachment->id }}
                                                </h3>
                                                <p class="mt-1 break-words text-[11px] text-slate-500">
                                                    Folder: {{ $folder?->folder_name ?: 'Unknown folder' }}
                                                </p>
                                                <p class="mt-1 text-[11px] text-slate-400">
                                                    File ID: {{ $attachment->id }}
                                                </p>
                                            </div>

                                            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-transparent transition dh-trash-select-indicator">
                                                <i class="fa-solid fa-check text-[10px]"></i>
                                            </span>
                                        </div>

                                        <div class="mt-5 space-y-2 rounded-2xl bg-slate-50 p-3">
                                            <div class="flex items-center justify-between gap-3 text-[11px]">
                                                <span class="text-slate-500">Type</span>
                                                <span class="max-w-[65%] truncate font-medium text-slate-700">
                                                    {{ $attachment->mime ?: 'Unknown' }}
                                                </span>
                                            </div>
                                            <div class="flex items-center justify-between gap-3 text-[11px]">
                                                <span class="text-slate-500">Size</span>
                                                <span class="font-medium text-slate-700">
                                                    {{ $sizeKb !== null ? $sizeKb . ' KB' : '—' }}
                                                </span>
                                            </div>
                                            <div class="flex items-center justify-between gap-3 text-[11px]">
                                                <span class="text-slate-500">Trashed</span>
                                                <span class="text-right font-medium text-slate-700">
                                                    {{ optional($attachment->trashed_at)->format('d M Y, h:i A') ?: '—' }}
                                                </span>
                                            </div>
                                        </div>

                                        <div class="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                                            <form method="POST" action="{{ route('dh.attachments.restore', $attachment) }}">
                                                @csrf
                                                @method('PATCH')
                                                <button type="submit"
                                                        class="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100">
                                                    <i class="fa-solid fa-rotate-left"></i>
                                                    Restore File
                                                </button>
                                            </form>

                                            <form method="POST"
                                                  action="{{ route('dh.attachments.forceDelete', $attachment) }}"
                                                  class="dh-trash-individual-delete"
                                                  data-confirm-message="Permanently delete this file? This cannot be undone.">
                                                @csrf
                                                @method('DELETE')
                                                <button type="submit"
                                                        class="inline-flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-100">
                                                    <i class="fa-solid fa-trash"></i>
                                                    Delete permanently
                                                </button>
                                            </form>
                                        </div>
                                    </article>
                                @endforeach
                            </div>
                        </section>
                    @endif

                @else
                    {{-- Empty state --}}
                    <div class="dh-glass rounded-3xl border border-dashed border-slate-300 px-6 py-16 text-center">
                        <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-slate-100 text-slate-400">
                            <i class="fa-regular fa-trash-can text-2xl"></i>
                        </div>
                        <h2 class="mt-5 text-lg font-bold text-slate-800">Your Trash is empty</h2>
                        <p class="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                            Items moved to Trash will appear here. You can restore them or permanently delete them from this page.
                        </p>
                        <a href="{{ route('dh.index') }}"
                           class="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-xs font-semibold text-white no-underline transition hover:bg-sky-700">
                            <i class="fa-solid fa-arrow-left"></i>
                            Back to My Drive
                        </a>
                    </div>
                @endif
            </main>
        </div>
    </div>
</section>

{{-- Bulk delete confirmation modal --}}
<div id="dh-trash-delete-modal"
     class="fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm"
     role="dialog"
     aria-modal="true"
     aria-labelledby="dh-trash-delete-modal-title">
    <div class="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div class="p-6">
            <div class="flex items-start gap-4">
                <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                    <i class="fa-solid fa-triangle-exclamation text-xl"></i>
                </div>
                <div class="min-w-0 flex-1">
                    <h3 id="dh-trash-delete-modal-title" class="text-lg font-bold text-slate-900">
                        Permanently delete selected items?
                    </h3>
                    <p class="mt-2 text-sm leading-6 text-slate-500">
                        This action cannot be undone. The selected folders and files will be permanently deleted.
                    </p>
                </div>
                <button type="button" id="dh-trash-delete-modal-close"
                        class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Close">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        </div>
        <div class="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
            <button type="button" id="dh-trash-delete-modal-cancel"
                    class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">
                Cancel
            </button>
            <button type="button" id="dh-trash-delete-modal-confirm"
                    class="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700">
                <i class="fa-solid fa-trash"></i>
                Delete Permanently
            </button>
        </div>
    </div>
</div>

@push('scripts')
<script>
$(function () {
    const $cards = $('.dh-trash-card');
    const $form = $('#dh-trash-bulk-form');
    const $trashRoot = $('#dh-trash-root');
    const $trashGridBtn = $('#dh-trash-grid-btn');
    const $trashListBtn = $('#dh-trash-list-btn');

    function setTrashView(view) {
        const isGrid = view === 'grid';

        $trashRoot.toggleClass('is-list-view', !isGrid);

        $trashGridBtn
            .toggleClass('is-active', isGrid)
            .attr('aria-pressed', isGrid ? 'true' : 'false');

        $trashListBtn
            .toggleClass('is-active', !isGrid)
            .attr('aria-pressed', !isGrid ? 'true' : 'false');
    }

    $trashGridBtn.on('click', function () {
        setTrashView('grid');
    });

    $trashListBtn.on('click', function () {
        setTrashView('list');
    });

    const $bulkBar = $('#dh-trash-bulk-bar');
    const $selectedCount = $('#dh-trash-selected-count');
    const $folderInputs = $('#dh-trash-folder-inputs');
    const $attachmentInputs = $('#dh-trash-attachment-inputs');
    const $selectAll = $('#dh-trash-select-all');
    const $restoreButton = $('#dh-trash-restore-selected');
    const $deleteButton = $('#dh-trash-delete-selected');
    const $deleteModal = $('#dh-trash-delete-modal');
    const $deleteModalConfirm = $('#dh-trash-delete-modal-confirm');

    let pendingBulkDelete = false;

    function selectedCards() {
        return $cards.filter('.is-selected');
    }

    function updateSelection() {
        const $selected = selectedCards();
        const selectedCount = $selected.length;
        const allSelected = $cards.length > 0 && selectedCount === $cards.length;

        $selectedCount.text(selectedCount);

        $bulkBar.toggleClass('hidden', selectedCount === 0);
        $bulkBar.toggleClass('flex', selectedCount > 0);

        $folderInputs.empty();
        $attachmentInputs.empty();

        $selected.each(function () {
            const $card = $(this);
            const type = $card.attr('data-trash-type');
            const id = $card.attr('data-trash-id');

            $('<input>', {
                type: 'hidden',
                name: type === 'folder' ? 'folder_ids[]' : 'attachment_ids[]',
                value: id
            }).appendTo(type === 'folder' ? $folderInputs : $attachmentInputs);
        });

        $selectAll
            .prop('disabled', $cards.length === 0)
            .html(allSelected
                ? '<i class="fa-regular fa-square"></i> Deselect All'
                : '<i class="fa-regular fa-square-check"></i> Select All'
            );
    }

    function setSelected($card, selected) {
        $card.toggleClass('is-selected', selected);
        $card.attr('aria-pressed', selected ? 'true' : 'false');

        $card.find('.dh-trash-select-indicator')
            .toggleClass('border-sky-500 bg-sky-500 text-white', selected)
            .toggleClass('border-slate-200 bg-white text-transparent', !selected);
    }

    function closeDeleteModal() {
        $deleteModal.removeClass('flex').addClass('hidden');
        $('body').css('overflow', '');
    }

    function openDeleteModal() {
        $deleteModal.removeClass('hidden').addClass('flex');
        $('body').css('overflow', 'hidden');
        $('#dh-trash-delete-modal-cancel').trigger('focus');
    }

    function submitBulkForm(action, method) {
        if (!selectedCards().length) {
            return;
        }

        $form.attr('action', action);
        $form.find('input[name="_method"]').remove();

        if (method !== 'POST') {
            $('<input>', {
                type: 'hidden',
                name: '_method',
                value: method
            }).appendTo($form);
        }

        // Native submit avoids recursively triggering submit handlers.
        $form[0].submit();
    }

    // Select or deselect a card by clicking its non-action area.
    $cards.on('click', function (event) {
        if ($(event.target).closest('button, a, form, input, select, textarea, label').length) {
            return;
        }

        const $card = $(this);
        setSelected($card, !$card.hasClass('is-selected'));
        updateSelection();
    });

    // Keyboard selection.
    $cards.on('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') {
            return;
        }

        if ($(event.target).closest('button, a, form, input, select, textarea, label').length) {
            return;
        }

        event.preventDefault();

        const $card = $(this);
        setSelected($card, !$card.hasClass('is-selected'));
        updateSelection();
    });

    // Select all / deselect all.
    $selectAll.on('click', function () {
        const allSelected = $cards.length > 0 &&
            selectedCards().length === $cards.length;

        $cards.each(function () {
            setSelected($(this), !allSelected);
        });

        updateSelection();
    });

    // Restore selected items.
    $restoreButton.on('click', function () {
        submitBulkForm(
            @json(route('dh.trash.restoreSelected')),
            'PATCH'
        );
    });

    // Open custom confirmation modal for bulk delete.
    $deleteButton.on('click', function () {
        if (!selectedCards().length) {
            return;
        }

        pendingBulkDelete = true;
        openDeleteModal();
    });

    $('#dh-trash-delete-modal-close, #dh-trash-delete-modal-cancel')
        .on('click', closeDeleteModal);

    $deleteModal.on('click', function (event) {
        if (event.target === this) {
            closeDeleteModal();
        }
    });

    $(document).on('keydown.dhTrashModal', function (event) {
        if (event.key === 'Escape' && !$deleteModal.hasClass('hidden')) {
            closeDeleteModal();
        }
    });

    $deleteModalConfirm.on('click', function () {
        if (!pendingBulkDelete || !selectedCards().length) {
            return;
        }

        pendingBulkDelete = false;
        $deleteModalConfirm
            .prop('disabled', true)
            .html('<i class="fa-solid fa-spinner fa-spin"></i> Deleting...');

        submitBulkForm(
            @json(route('dh.trash.forceDeleteSelected')),
            'DELETE'
        );
    });

    // Keep individual permanent-delete confirmations using a custom modal
    // is optional; this handler preserves the existing confirmation behavior.
    $('.dh-trash-individual-delete').on('submit', function (event) {
        const message = $(this).attr('data-confirm-message');

        if (message && !window.confirm(message)) {
            event.preventDefault();
        }
    });

    updateSelection();
});
</script>
@endpush

@endsection