$(function () {
    var rootEl = document.getElementById('dh-show-root');
    var isAdmin = rootEl && rootEl.dataset.isAdmin === '1';
    var canUpload = rootEl && rootEl.dataset.canUpload === '1';
    var canManage = rootEl && rootEl.dataset.canManage === '1';

    // ---------- Starred: folders and files ----------
    let dhStarToastTimer = null;

    function dhShowStarToast(message) {
        let $toast = $('#dh-show-star-toast');

        if (!$toast.length) {
            $toast = $(`
                <div id="dh-show-star-toast"
                     class="fixed bottom-5 right-5 z-[10000] hidden
                            w-[min(360px,calc(100vw-32px))]
                            rounded-2xl border border-slate-200
                            bg-white p-4 shadow-2xl">
                    <div class="flex items-start gap-3">
                        <div class="flex h-10 w-10 shrink-0 items-center
                                    justify-center rounded-xl bg-amber-50
                                    text-amber-500">
                            <i class="fa-solid fa-star"></i>
                        </div>
                        <div class="min-w-0 flex-1">
                            <p class="text-sm font-semibold text-slate-800">
                                Starred updated
                            </p>
                            <p data-dh-star-toast-message
                               class="mt-1 break-words text-xs text-slate-500"></p>
                        </div>
                        <button type="button"
                                data-dh-star-toast-close
                                class="flex h-9 w-9 shrink-0 items-center
                                    justify-center rounded-full
                                    border border-slate-200 bg-white
                                    text-slate-500 transition
                                    hover:bg-slate-100 hover:text-slate-800"
                                aria-label="Close notification">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                </div>
            `);

            $('body').append($toast);
        }

        $toast.find('[data-dh-star-toast-message]').text(message);
        $toast.removeClass('hidden');

        clearTimeout(dhStarToastTimer);

        dhStarToastTimer = setTimeout(function () {
            $toast.addClass('hidden');
        }, 3500);
    }

    $(document).on('click', '[data-dh-star-toast-close]', function (e) {
        e.preventDefault();
        $('#dh-show-star-toast').addClass('hidden');
        clearTimeout(dhStarToastTimer);
    });

    $(document).on('click', '[data-dh-star-toggle]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $btn = $(this);

        if ($btn.data('starBusy')) return;

        const root = document.getElementById('dh-show-root');
        const toggleUrl = root && root.dataset.starToggleUrl;
        const itemType = String($btn.attr('data-item-type') || '');
        const itemId = String($btn.attr('data-item-id') || '');
        const itemName = String($btn.attr('data-item-name') || 'Item');

        if (!toggleUrl) {
            alert('Starred URL not found. Please check show.blade.php.');
            return;
        }

        if (!['folder', 'file'].includes(itemType) || !itemId) {
            alert('Starred item information is missing.');
            return;
        }

        $btn.data('starBusy', true).addClass('opacity-60');

        $.ajax({
            url: toggleUrl,
            method: 'POST',
            data: {
                _token: $('meta[name="csrf-token"]').attr('content'),
                item_type: itemType,
                item_id: itemId
            }
        }).done(function (res) {
            if (!res || typeof res.starred !== 'boolean') {
                alert('The Starred status was not returned correctly.');
                return;
            }

            const isStarred = res.starred;

            // Update the clicked menu item.
            $btn.attr('data-starred', isStarred ? '1' : '0');

            $btn.find('i').first()
                .removeClass('fa-regular fa-solid')
                .addClass(isStarred ? 'fa-solid' : 'fa-regular');

            $btn.find('span').first().text(
                isStarred ? 'Remove from Starred' : 'Add to Starred'
            );

            // Keep duplicate representations in grid/list views in sync.
            $('[data-dh-star-toggle]').filter(function () {
                return String($(this).attr('data-item-type')) === itemType
                    && String($(this).attr('data-item-id')) === itemId;
            }).each(function () {
                const $other = $(this);

                $other.attr('data-starred', isStarred ? '1' : '0');

                $other.find('i').first()
                    .removeClass('fa-regular fa-solid')
                    .addClass(isStarred ? 'fa-solid' : 'fa-regular');

                $other.find('span').first().text(
                    isStarred ? 'Remove from Starred' : 'Add to Starred'
                );
            });

            const responseName = String(res.item_name || itemName);

            dhShowStarToast(
                responseName + (isStarred
                    ? ' added to Starred'
                    : ' removed from Starred')
            );
        }).fail(function (xhr) {
            console.error('Starred update failed:', xhr.responseText || xhr);
            alert(
                xhr.responseJSON && xhr.responseJSON.message
                    ? xhr.responseJSON.message
                    : 'Failed to update Starred. Please try again.'
            );
        }).always(function () {
            $btn.data('starBusy', false).removeClass('opacity-60');
        });
    });

    // ---------- Viewer modal (everyone) ----------
    var $viewerModal = $('#dh-viewer-modal');
    var $viewerTitle = $('#dh-viewer-title');
    var $viewerContent = $('#dh-viewer-content');
    var $downloadOne = $('#dh-download-current');

    var $folderUploadDropzone = $('#dh-folder-upload-dropzone');
    var folderSelectedFiles = [];

    const $folderCreateModal = $('#dh-folder-create-modal');

    $('#dh-open-folder-modal').on('click', function () {
        $folderCreateModal.removeClass('hidden').addClass('flex');
    });

    $(document).on('click', '[data-dh-folder-create-close]', function () {
        $folderCreateModal.removeClass('flex').addClass('hidden');
    });

    $folderCreateModal.on('click', function (e) {
        if (e.target === this) {
            $folderCreateModal.removeClass('flex').addClass('hidden');
        }
    });

    function fileKey(file) {
        return [file.name, file.size, file.lastModified, file.type].join('__');
    }

    function mergeUniqueFiles(existing, incoming) {
        const map = new Map();

        (existing || []).forEach(function (file) {
            map.set(fileKey(file), file);
        });

        (incoming || []).forEach(function (file) {
            map.set(fileKey(file), file);
        });

        return Array.from(map.values());
    }

    function syncFolderInputFiles() {
        if (!$folderUploadFile.length) return;
        const dt = new DataTransfer();

        folderSelectedFiles.forEach(function (file) {
            dt.items.add(file);
        });

        $folderUploadFile[0].files = dt.files;
    }

    function removeFolderSelectedFile(index) {
        folderSelectedFiles.splice(index, 1);
        syncFolderInputFiles();
        renderFolderSelectedFiles(folderSelectedFiles);
    }

    function closeViewerModal() {
        $viewerModal.removeClass('flex').addClass('hidden');
        $viewerTitle.text('File Preview');
        $viewerContent.empty();
        $downloadOne.attr('href', '#');
        $(document).off('.dhZoom');
    }

    function openSingleFileViewer($ctx) {
        const title = $ctx.attr('data-file-title') || 'File';
        const inlineUrl = $ctx.attr('data-inline-url') || '#';
        const downloadUrl = $ctx.attr('data-download-url') || '#';
        const mime = String($ctx.attr('data-file-type') || '').toLowerCase();

        $viewerTitle.text(title);
        $downloadOne.attr('href', downloadUrl);

        let html = '';

        if (mime.startsWith('image/')) {
            html = `
            <div class="dh-image-viewer flex h-full w-full items-center justify-center bg-slate-100 p-4 overflow-hidden">
                <img src="${inlineUrl}" 
                    alt="${title}" 
                    class="dh-zoom-img max-h-full max-w-full object-contain rounded-xl cursor-zoom-in transition-transform duration-200">
            </div>
        `;
        } else if (mime.startsWith('video/')) {
            html = `
            <div class="flex h-full w-full items-center justify-center bg-black p-4">
                <video src="${inlineUrl}" controls class="max-h-full max-w-full rounded-xl bg-black"></video>
            </div>
        `;
        } else if (mime.includes('pdf')) {
            html = `
            <div class="h-full w-full bg-slate-100">
                <iframe src="${inlineUrl}" class="block h-full w-full border-0 bg-white" loading="lazy"></iframe>
            </div>
        `;
        } else {
            html = `
            <div class="h-full w-full bg-slate-100">
                <iframe src="${inlineUrl}" class="block h-full w-full border-0 bg-white" loading="lazy"></iframe>
            </div>
        `;
        }

        $viewerContent.html(html);

        setTimeout(() => {
            const $img = $viewerContent.find('.dh-zoom-img');
            if (!$img.length) return;

            let scale = 1;
            let isDragging = false;
            let startX, startY, translateX = 0, translateY = 0;

            // Click zoom
            $img.on('click', function () {
                scale = scale === 1 ? 2 : 1;
                $(this).css({
                    transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`,
                    cursor: scale > 1 ? 'grab' : 'zoom-in'
                });
            });

            // Mouse wheel zoom
            $img.on('wheel', function (e) {
                e.preventDefault();

                scale += e.originalEvent.deltaY * -0.001;
                scale = Math.min(Math.max(1, scale), 5);

                $(this).css({
                    transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`
                });
            });

            // Drag to move
            $img.on('mousedown', function (e) {
                if (scale <= 1) return;

                isDragging = true;
                startX = e.pageX - translateX;
                startY = e.pageY - translateY;

                $(this).css('cursor', 'grabbing');
            });

            $(document).on('mousemove.dhZoom', function (e) {
                if (!isDragging) return;

                translateX = e.pageX - startX;
                translateY = e.pageY - startY;

                $img.css({
                    transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`
                });
            });

            $(document).on('mouseup.dhZoom', function () {
                isDragging = false;
                if (scale > 1) $img.css('cursor', 'grab');
            });

        }, 50);

        $viewerModal.removeClass('hidden').addClass('flex');
    }

    $(document).on('click', '[data-dh-view-close]', function (e) {
        e.preventDefault();
        closeViewerModal();
    });

    $viewerModal.on('click', function (e) {
        if (e.target === this) {
            closeViewerModal();
        }
    });

    function dhToggleSelectedFile($ctx) {
        if (typeof dhFileSelectionMode === 'undefined' || !dhFileSelectionMode) {
            return false;
        }

        const id = String($ctx.attr('data-att-id') || '');
        if (!id) return true;

        if (dhSelectedFileIds.has(id)) {
            dhSelectedFileIds.delete(id);
        } else {
            dhSelectedFileIds.add(id);
        }

        dhUpdateBulkSelectionUI();
        return true;
    }

    $(document).on('click', '[data-file-card]', function (e) {
        // Keep three-dot menu actions and links working normally.
        if ($(e.target).closest('button, a').length) return;

        const $ctx = $(this);

        // Selection mode: select the card instead of opening it.
        if (dhToggleSelectedFile($ctx)) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        // Normal mode: open the file.
        openSingleFileViewer($ctx);
    });

    $(document).on('click', '[data-file-row]', function (e) {
        if ($(e.target).closest(
            'button, a, .dh-list-action-cell, .dh-list-action-anchor, [data-file-menu]'
        ).length) {
            return;
        }

        const $ctx = $(this);

        // Selection mode: select the row instead of opening it.
        if (dhToggleSelectedFile($ctx)) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        // Normal mode: open the file.
        openSingleFileViewer($ctx);
    });

    $('#dh-download-current').on('click', function (e) {
        e.preventDefault();
        var href = $(this).attr('href');
        if (!href || href === '#') return;
        window.open(href, '_blank');
    });

    // ---------- Upload logic (admin + consultant) ----------
    if (canUpload) {
        var $uploadModal = $('#dh-upload-modal');
        var $uploadForm = $('#dh-upload-form');
        var $uploadFile = $('#dh-upload-file');
        var $uploadTitle = $('#dh-upload-title');
        var $existingWrap = $('#dh-existing-wrap');
        var $existingName = $('#dh-existing-name');
        var $selectedCount = $('#dh-selected-count');
        var $selectedList = $('#dh-selected-list');
        var $selectedEmpty = $('#dh-selected-empty');
        var $dropzone = $('#dh-dropzone');
        var droppedFiles = [];

        var $replaceModal = $('#dh-replace-modal');
        var pendingUploadBtn = null;

        var $folderUploadForm = $('#dh-folder-upload-form');
        var $folderUploadFile = $('#dh-folder-upload-file');
        var $folderDropzone = $('#dh-folder-dropzone');
        var $folderQueue = $('#dh-folder-upload-queue');
        var $folderQueueClose = $('#dh-folder-queue-close');
        var $folderQueueSub = $('#dh-folder-queue-sub');
        var $folderSelectedCount = $('#dh-folder-selected-count');
        var $folderSelectedList = $('#dh-folder-selected-list');
        var $folderSelectedEmpty = $('#dh-folder-selected-empty');
        var $folderQueueBar = $('#dh-folder-queue-bar');
        var $folderUploadModal = $('#dh-folder-upload-modal');
        var $openFolderUploadModal = $('#dh-open-upload-modal, #dh-open-upload-modal-empty');
        var $folderUploadDate = $('#dh-folder-upload-date');
        var $folderUploadDescription = $('#dh-folder-upload-description');
        var droppedFolderFiles = [];

        function openFolderUploadModal() {
            folderSelectedFiles = [];
            droppedFolderFiles = [];
            $folderUploadFile.val('');
            $folderUploadDate.val(new Date().toISOString().slice(0, 10));
            $folderUploadDescription.val('');
            renderFolderSelectedFiles(folderSelectedFiles);
            $folderUploadModal.removeClass('hidden').addClass('flex');
        }

        function closeFolderUploadModal() {
            folderSelectedFiles = [];
            droppedFolderFiles = [];
            $folderUploadFile.val('');
            $folderUploadDescription.val('');
            renderFolderSelectedFiles(folderSelectedFiles);
            $folderUploadDropzone.removeClass('ring-2 ring-sky-300 border-sky-400 bg-sky-50/70');
            $folderUploadModal.removeClass('flex').addClass('hidden');
        }

        $openFolderUploadModal.on('click', function () {
            openFolderUploadModal();
        });

        $(document).on('click', '[data-dh-folder-upload-close]', function () {
            closeFolderUploadModal();
        });

        $folderUploadModal.on('click', function (e) {
            if (e.target === this) {
                closeFolderUploadModal();
            }
        });

        function renderFolderSelectedFiles(files) {
            const list = files || [];

            $folderSelectedCount.text('Selected: ' + list.length + ' file' + (list.length === 1 ? '' : 's'));

            if (!list.length) {
                $folderSelectedList.addClass('hidden').empty();
                $folderSelectedEmpty.removeClass('hidden');
                return;
            }

            $folderSelectedEmpty.addClass('hidden');
            $folderSelectedList.removeClass('hidden').empty();

            list.forEach(function (f, i) {
                const sizeKb = f.size ? Math.round(f.size / 1024) : null;

                const $line = $('<div></div>')
                    .addClass('flex items-start justify-between gap-3 px-3 py-2 rounded-xl border border-slate-200 bg-white');

                const $left = $('<div></div>')
                    .addClass('min-w-0 flex-1');

                const $name = $('<div></div>')
                    .addClass('text-[11px] text-slate-700')
                    .css({
                        whiteSpace: 'normal',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word'
                    })
                    .text((i + 1) + '. ' + f.name);

                const $meta = $('<div></div>')
                    .addClass('mt-1 text-[10px] text-slate-400')
                    .text(sizeKb ? (sizeKb + ' KB') : '');

                const $remove = $('<button type="button"></button>')
                    .addClass('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100')
                    .attr('title', 'Remove file')
                    .attr('data-folder-remove-index', i)
                    .html('<i class="fa-solid fa-xmark text-[10px]"></i>');

                $left.append($name).append($meta);
                $line.append($left).append($remove);
                $folderSelectedList.append($line);
            });
        }

        function showFolderQueue(message) {
            $folderQueueSub.text(message || 'Preparing upload...');
            $folderQueue.removeClass('hidden');
        }

        function closeFolderQueue() {
            $folderQueue.addClass('hidden');
            $folderQueueBar.css('width', '0%');
            $folderQueueSub.text('Preparing upload...');
            $folderSelectedCount.text('Selected: 0 files');
            $folderSelectedList.addClass('hidden').empty();
            $folderSelectedEmpty.removeClass('hidden');
        }

        $folderQueueClose.on('click', function () {
            closeFolderQueue();
        });

        $folderUploadFile.on('change', function () {
            const newFiles = this.files ? Array.from(this.files) : [];
            folderSelectedFiles = mergeUniqueFiles(folderSelectedFiles, newFiles);
            droppedFolderFiles = folderSelectedFiles.slice();
            syncFolderInputFiles();
            renderFolderSelectedFiles(folderSelectedFiles);
        });

        $(document).on('click', '[data-folder-remove-index]', function () {
            const index = Number($(this).attr('data-folder-remove-index'));
            if (Number.isNaN(index)) return;
            removeFolderSelectedFile(index);
        });

        $(document).on('dragover drop', function (e) {
            e.preventDefault();
        });

        if ($folderUploadDropzone.length) {
            $folderUploadDropzone.on('dragenter dragover', function (e) {
                e.preventDefault();
                e.stopPropagation();
                $folderUploadDropzone.addClass('ring-2 ring-sky-300 border-sky-400 bg-sky-50/70');
            });

            $folderUploadDropzone.on('dragleave dragend', function (e) {
                e.preventDefault();
                e.stopPropagation();
                $folderUploadDropzone.removeClass('ring-2 ring-sky-300 border-sky-400 bg-sky-50/70');
            });

            $folderUploadDropzone.on('drop', function (e) {
                e.preventDefault();
                e.stopPropagation();
                $folderUploadDropzone.removeClass('ring-2 ring-sky-300 border-sky-400 bg-sky-50/70');

                const dt = e.originalEvent.dataTransfer;
                const newFiles = dt && dt.files ? Array.from(dt.files) : [];
                if (!newFiles.length) return;

                folderSelectedFiles = mergeUniqueFiles(folderSelectedFiles, newFiles);
                droppedFolderFiles = folderSelectedFiles.slice();
                syncFolderInputFiles();
                renderFolderSelectedFiles(folderSelectedFiles);
            });
        }

        $folderUploadForm.on('submit', function (e) {
            const selectedFiles = folderSelectedFiles.length
                ? folderSelectedFiles
                : ($folderUploadFile[0] && $folderUploadFile[0].files ? Array.from($folderUploadFile[0].files) : []);

            const docDate = ($folderUploadDate.val() || '').trim();
            const description = ($folderUploadDescription.val() || '').trim();

            if (!selectedFiles.length) {
                e.preventDefault();
                alert('Please choose at least one file.');
                return;
            }

            if (!docDate) {
                e.preventDefault();
                alert('Please choose the date.');
                return;
            }

            e.preventDefault();

            var action = $folderUploadForm.attr('action');
            var token = $folderUploadForm.find('input[name="_token"]').val();

            var formData = new FormData();
            formData.append('_token', token);
            formData.append('doc_date', docDate);
            formData.append('description', description);

            selectedFiles.forEach(function (f) {
                formData.append('files[]', f);
            });

            closeFolderUploadModal();
            showFolderQueue('Uploading ' + selectedFiles.length + ' item' + (selectedFiles.length === 1 ? '' : 's'));

            $.ajax({
                url: action,
                method: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                xhr: function () {
                    const xhr = new window.XMLHttpRequest();

                    xhr.upload.addEventListener('progress', function (evt) {
                        if (evt.lengthComputable) {
                            const percent = Math.round((evt.loaded / evt.total) * 100);
                            $folderQueueBar.css('width', percent + '%');
                            $folderQueueSub.text('Uploading... ' + percent + '%');
                        }
                    }, false);

                    return xhr;
                },
                success: function () {
                    $folderQueueBar.css('width', '100%');
                    $folderQueueSub.text('Upload complete');
                    setTimeout(() => {
                        closeFolderQueue();
                        window.location.reload();
                    }, 400);
                },
                error: function (xhr) {
                    console.error(xhr);
                    $folderQueueSub.text('Upload failed');
                    $folderQueueBar.css('width', '0%');
                    alert('Failed to upload files to this folder. Please try again.');
                }
            });
        });

        function renderSelectedFiles(files) {
            const list = files || [];

            $selectedCount.text('Selected: ' + list.length + ' file' + (list.length === 1 ? '' : 's'));

            if (!list.length) {
                $selectedList.addClass('hidden').empty();
                $selectedEmpty.removeClass('hidden');
                return;
            }

            $selectedEmpty.addClass('hidden');
            $selectedList.removeClass('hidden').empty();

            list.forEach(function (f, i) {
                const sizeKb = f.size ? Math.round(f.size / 1024) : null;
                const line = $('<div></div>')
                    .addClass('flex items-start justify-between gap-3 px-2 py-1 rounded-lg hover:bg-white/5')
                    .append(
                        $('<span></span>')
                            .addClass('min-w-0 flex-1 text-[11px] text-slate-200')
                            .css({
                                'white-space': 'normal',
                                'overflow-wrap': 'anywhere',
                                'word-break': 'break-word'
                            })
                            .text((i + 1) + '. ' + f.name)
                    )
                    .append(
                        $('<span></span>')
                            .addClass('shrink-0 text-[10px] text-slate-400 whitespace-nowrap')
                            .text(sizeKb ? (sizeKb + ' KB') : '')
                    );

                $selectedList.append(line);
            });
        }

        function openAttachUploadModal(btn) {
            var $btn = $(btn);
            var $row = $btn.closest('tr');

            droppedFiles = [];

            var recordName = $.trim($row.find('td').eq(1).text()) || 'Record';
            var uploadUrl = $btn.data('upload-url');

            var hasFile = String($row.data('has-file')) === '1';
            var existing = $row.data('file-name') || $btn.data('existing-name') || '';

            $uploadTitle.text('Upload Attachments – ' + recordName);
            $uploadForm.attr('action', uploadUrl);

            $uploadFile.val('');
            renderSelectedFiles([]);

            if (hasFile && existing) {
                $existingWrap.removeClass('hidden');
                $existingName.text(existing);
            } else {
                $existingWrap.addClass('hidden');
                $existingName.text('');
            }

            $uploadModal.removeClass('hidden').addClass('flex');
        }

        function closeAttachUploadModal() {
            droppedFiles = [];
            $uploadFile.val('');
            renderSelectedFiles([]);
            $uploadModal.removeClass('flex').addClass('hidden');
        }

        function openReplaceModal(existingName) {
            var msg = 'This record already has an attachment';
            if (existingName) {
                msg += ' (“' + existingName + '”).';
            } else {
                msg += '.';
            }
            msg += ' Uploading a new file will permanently replace it. Continue?';

            $('#dh-replace-text').text(msg);

            $replaceModal
                .removeClass('hidden')
                .addClass('flex')
                .attr('aria-hidden', 'false');
        }

        function closeReplaceModal() {
            $replaceModal
                .addClass('hidden')
                .removeClass('flex')
                .attr('aria-hidden', 'true');
        }

        function uploadFilesDirect(files) {

            const action = $folderUploadForm.attr('action');
            const token = $folderUploadForm.find('input[name="_token"]').val();

            const docDate = new Date().toISOString().slice(0, 10);
            const description = '';

            let formData = new FormData();
            formData.append('_token', token);
            formData.append('doc_date', docDate);
            formData.append('description', description);

            const allowed = [
                'application/pdf',
                'image/',
                'video/',
                'application/vnd.ms-excel',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            ];

            const allowedExtensions = ['.xls', '.xlsx', '.xlsm', '.csv'];
            const MAX = 25 * 1024 * 1024;

            const invalidSizeFiles = [];
            const invalidTypeFiles = [];

            const validFiles = files.filter(f => {

                if (!f.name) return false;

                const isExtensionValid = allowedExtensions.some(ext =>
                    f.name.toLowerCase().endsWith(ext)
                );

                const isTypeValid =
                    (f.type && allowed.some(type => f.type.startsWith(type))) || isExtensionValid;

                if (!isTypeValid) {
                    invalidTypeFiles.push(f.name);
                    return false;
                }

                if (f.size > MAX) {
                    invalidSizeFiles.push(f.name);
                    return false;
                }

                return true;
            });

            // Combined alert (clean UX)
            let messages = [];

            if (invalidSizeFiles.length) {
                messages.push('These files exceed 25MB:\n' + invalidSizeFiles.join('\n'));
            }

            if (invalidTypeFiles.length) {
                messages.push('Unsupported file types:\n' + invalidTypeFiles.join('\n'));
            }

            if (messages.length) {
                alert(messages.join('\n\n'));
            }

            if (!validFiles.length) {
                alert('No valid files to upload.');
                return;
            }

            validFiles.forEach(f => formData.append('files[]', f));

            // Loader
            showFolderQueue(
                'Uploading ' + validFiles.length + ' file' + (validFiles.length === 1 ? '' : 's')
            );

            $.ajax({
                url: action,
                method: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                xhr: function () {
                    const xhr = new XMLHttpRequest();

                    xhr.upload.addEventListener('progress', function (evt) {
                        if (evt.lengthComputable) {
                            const percent = Math.round((evt.loaded / evt.total) * 100);
                            $folderQueueBar.css('width', percent + '%');
                            $folderQueueSub.text('Uploading... ' + percent + '%');
                        }
                    });

                    return xhr;
                },
                success: function () {
                    $folderQueueBar.css('width', '100%');
                    $folderQueueSub.text('Upload complete');

                    setTimeout(() => {
                        closeFolderQueue();
                        window.location.reload();
                    }, 400);
                },
                error: function (xhr) {
                    console.error(xhr);
                    $folderQueueSub.text('Upload failed');
                    alert('Upload failed. Try again.');
                }
            });
        }

        $(document).on('click', '[data-dh-upload]', function (e) {
            e.preventDefault();

            var $btn = $(this);
            var $row = $btn.closest('tr');

            var hasFile = String($row.data('has-file')) === '1';
            var existing = $row.data('file-name') || $btn.data('existing-name') || '';

            if (hasFile && existing) {
                pendingUploadBtn = this;
                openReplaceModal(existing);
            } else {
                openAttachUploadModal(this);
            }
        });

        $(document).on('click', '[data-dh-replace-cancel]', function (e) {
            e.preventDefault();
            pendingUploadBtn = null;
            closeReplaceModal();
        });

        $('#dh-replace-confirm').on('click', function (e) {
            e.preventDefault();
            if (!pendingUploadBtn) return;
            closeReplaceModal();
            openAttachUploadModal(pendingUploadBtn);
            pendingUploadBtn = null;
        });

        $(document).on('click', '[data-dh-upload-close]', function (e) {
            e.preventDefault();
            closeAttachUploadModal();
        });

        $uploadModal.on('click', function (e) {
            if (e.target === this) {
                closeAttachUploadModal();
            }
        });

        $uploadFile.on('change', function () {
            droppedFiles = [];
            const files = this.files ? Array.from(this.files) : [];
            renderSelectedFiles(files);
        });

        if ($dropzone.length) {
            $dropzone.on('dragenter dragover', function (e) {
                e.preventDefault();
                e.stopPropagation();
                $dropzone.addClass('ring-1 ring-sky-500 bg-slate-900/80');
            });

            $dropzone.on('dragleave dragend', function (e) {
                e.preventDefault();
                e.stopPropagation();
                $dropzone.removeClass('ring-1 ring-sky-500 bg-slate-900/80');
            });

            $dropzone.on('drop', function (e) {
                e.preventDefault();
                e.stopPropagation();
                $dropzone.removeClass('ring-1 ring-sky-500 bg-slate-900/80');

                var dt = e.originalEvent.dataTransfer;
                if (!dt || !dt.files || !dt.files.length) return;

                droppedFiles = Array.from(dt.files || []);
                $uploadFile.val('');
                renderSelectedFiles(droppedFiles);
            });
        }

        // ---------- Drag-and-drop move confirmation modal ----------

        const $dragMoveConfirmModal = $('#dh-drag-move-confirm-modal');
        const $dragMoveConfirmTitle = $('#dh-drag-move-confirm-title');
        const $dragMoveConfirmDescription = $('#dh-drag-move-confirm-description');
        const $dragMoveConfirmDestination = $('#dh-drag-move-confirm-destination');
        const $dragMoveConfirmIcon = $('#dh-drag-move-confirm-icon');
        const $dragMoveConfirmButton = $('#dh-drag-move-confirm-button');

        let dhPendingDragMove = null;

        function dhOpenDragMoveConfirm(options, onConfirm) {
            dhPendingDragMove = onConfirm;

            $dragMoveConfirmTitle.text(options.title || 'Confirm Move');
            $dragMoveConfirmDescription.text(options.description || '');
            $dragMoveConfirmDestination.text(options.destination || '—');

            $dragMoveConfirmIcon.attr(
                'class',
                options.type === 'file'
                    ? 'fa-solid fa-file text-xl'
                    : 'fa-solid fa-folder-open text-xl'
            );

            $dragMoveConfirmModal.removeClass('hidden').addClass('flex');

            setTimeout(function () {
                $dragMoveConfirmButton.trigger('focus');
            }, 30);
        }

        function dhCloseDragMoveConfirm() {
            dhPendingDragMove = null;
            $dragMoveConfirmModal.removeClass('flex').addClass('hidden');
        }

        $(document).on(
            'click.dhDragMoveConfirm',
            '[data-dh-drag-move-cancel]',
            function (e) {
                e.preventDefault();
                e.stopPropagation();

                // Cancel only: never execute the pending move.
                dhCloseDragMoveConfirm();
            }
        );

        $dragMoveConfirmModal.on('click.dhDragMoveConfirm', function (e) {
            if (e.target === this) {
                dhCloseDragMoveConfirm();
            }
        });

        $dragMoveConfirmButton.on('click', function (e) {
            e.preventDefault();

            if (typeof dhPendingDragMove !== 'function') {
                dhCloseDragMoveConfirm();
                return;
            }

            const action = dhPendingDragMove;

            // Clear the pending action and close first to prevent double clicks.
            dhCloseDragMoveConfirm();

            action();
        });

        $(document).on('keydown.dhDragMoveConfirm', function (e) {
            if (
                e.key === 'Escape' &&
                !$dragMoveConfirmModal.hasClass('hidden')
            ) {
                dhCloseDragMoveConfirm();
            }
        });

        // ==============================
        // GLOBAL DROP (FINAL STABLE)
        // ==============================
        
        var $mainDropArea = $('#dh-main-drop-area');

        // Identify a drag that originates from an existing Document Hub file.
        // External files dragged from the computer will not have this marker.
        function isDhExistingAttachmentDrag(e) {
            const nativeEvent = e && e.originalEvent;
            const dataTransfer = nativeEvent && nativeEvent.dataTransfer;

            const types = dataTransfer && dataTransfer.types
                ? Array.from(dataTransfer.types)
                : [];

            return (
                types.includes('application/x-dh-attachment-id') ||
                types.includes('application/x-dh-folder-id')
            );
        }

        if ($mainDropArea.length) {
            let dragCounter = 0;

            $mainDropArea.on('dragenter', function (e) {
                // Do not show the upload overlay for an existing Document Hub file.
                if (isDhExistingAttachmentDrag(e)) {
                    $(this).removeClass(
                        'dh-drop-active ring-2 ring-sky-400 bg-sky-50'
                    );
                    return;
                }

                e.preventDefault();
                e.stopPropagation();

                dragCounter++;

                $(this).addClass(
                    'dh-drop-active ring-2 ring-sky-400 bg-sky-50'
                );
            });

            $mainDropArea.on('dragleave', function (e) {
                // Internal file dragging must not affect the upload overlay.
                if (isDhExistingAttachmentDrag(e)) {
                    return;
                }

                e.preventDefault();
                e.stopPropagation();

                dragCounter--;

                if (dragCounter <= 0) {
                    dragCounter = 0;

                    $(this).removeClass(
                        'dh-drop-active ring-2 ring-sky-400 bg-sky-50'
                    );
                }
            });

            $mainDropArea.on('drop', function (e) {
                const nativeEvent = e.originalEvent;
                const dataTransfer = nativeEvent && nativeEvent.dataTransfer;
                const isInternalMove = isDhExistingAttachmentDrag(e);

                dragCounter = 0;

                $(this).removeClass(
                    'dh-drop-active ring-2 ring-sky-400 bg-sky-50'
                );

                e.preventDefault();

                if (isInternalMove) {
                    /*
                    * IMPORTANT:
                    * Do not stop propagation here.
                    *
                    * If the file was dropped on a folder card or row,
                    * the Document Hub move handler must receive the event.
                    *
                    * If it was dropped on the blank file area, do nothing.
                    * Never upload an existing Document Hub attachment.
                    */
                    return;
                }

                // Only external file drops should reach the upload function.
                e.stopPropagation();

                const files = dataTransfer && dataTransfer.files
                    ? Array.from(dataTransfer.files)
                    : [];

                if (!files.length) {
                    return;
                }

                uploadFilesDirect(files);
            });
        }

        $uploadForm.on('submit', function (e) {
            if (droppedFiles && droppedFiles.length) {
                e.preventDefault();

                var action = $uploadForm.attr('action');
                var token = $uploadForm.find('input[name="_token"]').val();

                var formData = new FormData();
                formData.append('_token', token);

                droppedFiles.forEach(function (f) {
                    formData.append('files[]', f);
                });

                $.ajax({
                    url: action,
                    method: 'POST',
                    data: formData,
                    processData: false,
                    contentType: false,
                    success: function () {
                        closeAttachUploadModal();
                        window.location.reload();
                    },
                    error: function (xhr) {
                        console.error(xhr);
                        alert('Failed to upload files. Please try again.');
                    }
                });

                return;
            }

            return true;
        });

        $(document).on('keydown', function (e) {
            if (e.key === 'Escape') {
                closeAttachUploadModal();
                closeReplaceModal();
                closeViewerModal();
            }
        });
    }

    // ---------- Delete logic (admin only) ----------
    if (isAdmin) {
        var $deleteModal = $('#dh-delete-modal');
        var $deleteText = $('#dh-delete-text');
        var $deleteForm = $('#dh-delete-form');
        var pendingDeleteUrl = null;

        function openDeleteModal(name, url) {
            pendingDeleteUrl = url || null;

            $deleteText.text(
                'Are you sure you want to delete "' + name +
                '"? This will also delete any attached file.'
            );

            $deleteModal
                .removeClass('hidden')
                .addClass('flex')
                .attr('aria-hidden', 'false');
        }

        function closeDeleteModal() {
            pendingDeleteUrl = null;
            $deleteModal
                .addClass('hidden')
                .removeClass('flex')
                .attr('aria-hidden', 'true');
        }

        $(document).on('click', '[data-dh-delete]', function (e) {
            e.preventDefault();

            var $btn = $(this);
            var $row = $btn.closest('tr');

            var hasFile = String($row.data('has-file')) === '1';
            var name = $btn.data('record-name') || 'this record';
            var url = $btn.data('delete-url') || '';

            if (!url) {
                return;
            }

            if (!hasFile) {
                $deleteForm.attr('action', url);
                $deleteForm.trigger('submit');
                return;
            }

            openDeleteModal(name, url);
        });

        $(document).on('click', '[data-dh-delete-cancel]', function (e) {
            e.preventDefault();
            closeDeleteModal();
        });

        $('#dh-delete-confirm').on('click', function (e) {
            e.preventDefault();
            if (!pendingDeleteUrl) {
                closeDeleteModal();
                return;
            }

            $deleteForm.attr('action', pendingDeleteUrl);
            $deleteForm.trigger('submit');
        });

        $deleteModal.on('click', function (e) {
            if (e.target === this) {
                closeDeleteModal();
            }
        });

        $(document).on('keydown', function (e) {
            if (e.key === 'Escape') {
                closeDeleteModal();
                closeViewerModal();
            }
        });
    }

    if (!isAdmin && !canUpload) {
        $(document).on('keydown', function (e) {
            if (e.key === 'Escape') closeViewerModal();
        });
    }

    if (canManage) {
        $(document).on('click', '[data-file-rename]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const $ctx = getFileContext(this);
            pendingFileRenameUrl = $ctx.data('rename-url') || '';
            $fileRenameInput.val($ctx.data('file-title') || '');
            closeFileMenus();
            $fileRenameModal.removeClass('hidden').addClass('flex');
            setTimeout(() => $fileRenameInput.trigger('focus'), 50);
        });

        $(document).on('click', '[data-file-edit-description]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const $ctx = getFileContext(this);
            if (!$ctx.length) return;

            const currentDescription = String($ctx.attr('data-file-description') || '').trim();
            const descriptionUrl =
                $(this).data('description-url') ||
                $ctx.attr('data-description-url') ||
                '';

            const fileTitle = $ctx.attr('data-file-title') || 'File';

            if (!descriptionUrl) {
                alert('Description update URL not found.');
                return;
            }

            closeFileMenus();
            openDescriptionModal($ctx, descriptionUrl, currentDescription, fileTitle);
        });

        $(document).on('click', '[data-file-move]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const $ctx = getFileContext(this);
            pendingFileMoveUrl = $ctx.data('move-url') || '';

            pendingBulkFileMove = false;

            selectedMoveFolderId = '';
            $fileMoveFolderId.val('');
            moveTreeState.term = '';
            moveTreeState.expanded = {};

            closeFileMenus();
            $fileMoveSearch.val('');
            renderFileMoveTree();
            $fileMoveModal.removeClass('hidden').addClass('flex');

            setTimeout(function () {
                $fileMoveSearch.trigger('focus');
            }, 60);
        });

        // ---------- Bulk move selected files ----------
        $('#dh-move-selected-files').on('click', function (e) {
            e.preventDefault();
            e.stopPropagation();

            if (!dhSelectedFileIds || dhSelectedFileIds.size === 0) {
                alert('Please select at least one file.');
                return;
            }

            const bulkUrl = $(this).attr('data-bulk-move-url');

            if (!bulkUrl) {
                alert('Bulk move URL was not found. Please check the button in show.blade.php.');
                return;
            }

            pendingBulkFileMove = true;
            pendingFileMoveUrl = bulkUrl;

            selectedMoveFolderId = '';
            $fileMoveFolderId.val('');
            moveTreeState.term = '';
            moveTreeState.expanded = {};

            closeFileMenus();
            $fileMoveSearch.val('');
            renderFileMoveTree();

            // Reuse the existing destination-folder tree modal.
            $fileMoveModal.removeClass('hidden').addClass('flex');

            setTimeout(function () {
                $fileMoveSearch.trigger('focus');
            }, 60);
        });

        // ---------- Folder tree move modal ----------

        const $folderMoveModal = $('#dh-folder-move-modal');
        const $folderMoveForm = $('#dh-folder-move-form');
        const $folderMoveTarget = $('#dh-folder-move-target');
        const $folderMoveTree = $('#dh-folder-move-tree');
        const $folderMoveSearch = $('#dh-folder-move-search');
        const $folderMoveSelected = $('#dh-folder-move-selected');
        const $folderMoveSourceName = $('#dh-folder-move-source-name');
        const $folderMoveEmpty = $('#dh-folder-move-empty');
        const $folderMoveConfirm = $('#dh-folder-move-confirm');

        let dhMoveSourceId = '';
        let dhMoveSourceParentId = '';
        let dhMoveUrl = '';
        let dhMoveSelectedId = '';
        let dhMoveSearchTerm = '';
        let dhMoveExpanded = {};
        let dhMoveTreeMap = { byParent: {}, byId: {} };

        const dhMoveFolders = Array.isArray(window.dhMoveFolderOptions)
            ? window.dhMoveFolderOptions
            : [];

        function dhMoveEscape(value) {
            return String(value ?? '').replace(/[&<>"']/g, function (char) {
                return {
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#039;'
                }[char];
            });
        }

        function dhBuildMoveTree() {
            const byParent = {};
            const byId = {};

            dhMoveFolders.forEach(function (folder) {
                const id = String(folder.id);
                const parentId = folder.parent_id == null
                    ? 'root'
                    : String(folder.parent_id);

                byId[id] = folder;

                if (!byParent[parentId]) {
                    byParent[parentId] = [];
                }

                byParent[parentId].push(folder);
            });

            Object.values(byParent).forEach(function (items) {
                items.sort(function (a, b) {
                    return String(a.name).localeCompare(String(b.name));
                });
            });

            dhMoveTreeMap = { byParent, byId };
        }

        function dhGetMoveDescendants(folderId, result = new Set()) {
            const id = String(folderId);

            (dhMoveTreeMap.byParent[id] || []).forEach(function (child) {
                const childId = String(child.id);

                if (result.has(childId)) return;

                result.add(childId);
                dhGetMoveDescendants(childId, result);
            });

            return result;
        }

        function dhMovePath(folderId) {
            const parts = [];
            const visited = new Set();
            let current = dhMoveTreeMap.byId[String(folderId)];

            while (current && !visited.has(String(current.id))) {
                const id = String(current.id);
                visited.add(id);
                parts.unshift(String(current.name));

                current = current.parent_id == null
                    ? null
                    : dhMoveTreeMap.byId[String(current.parent_id)];
            }

            return parts.join(' / ');
        }

        function dhMoveNodeMatches(folder, term) {
            if (!term) return true;

            const id = String(folder.id);
            const nameMatches = String(folder.name || '')
                .toLowerCase()
                .includes(term);

            const pathMatches = dhMovePath(id)
                .toLowerCase()
                .includes(term);

            const childMatches = (dhMoveTreeMap.byParent[id] || [])
                .some(child => dhMoveNodeMatches(child, term));

            return nameMatches || pathMatches || childMatches;
        }

        function dhRenderMoveNodes(parentKey, level, blockedIds, currentParentId) {
            const folders = dhMoveTreeMap.byParent[parentKey] || [];
            let html = '';

            folders.forEach(function (folder) {
                if (!dhMoveNodeMatches(folder, dhMoveSearchTerm)) return;

                const id = String(folder.id);
                const children = dhMoveTreeMap.byParent[id] || [];
                const hasChildren = children.length > 0;

                const isSource = id === dhMoveSourceId;
                const isCurrentParent = id === dhMoveSourceParentId;
                const isBlocked = blockedIds.has(id);
                const isDisabled = isSource || isCurrentParent || isBlocked;

                const isSelected = id === dhMoveSelectedId;
                const isExpanded = !!dhMoveExpanded[id] || !!dhMoveSearchTerm;

                const label = isSource
                    ? 'Current folder'
                    : isCurrentParent
                        ? 'Current parent'
                        : isBlocked
                            ? 'Inside current folder'
                            : folder.parent_id == null
                                ? 'Main folder'
                                : 'Subfolder';

                html += `
                    <div class="mb-1" data-dh-move-node="${id}">
                        <div
                            class="flex items-center gap-1 rounded-xl border
                                ${isSelected ? 'border-sky-300 bg-sky-50' : 'border-transparent'}
                                ${isDisabled ? 'opacity-60' : 'hover:bg-slate-50'}"
                            style="margin-left:${level * 18}px">

                            <button type="button"
                                class="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100
                                    ${hasChildren ? '' : 'invisible'}"
                                data-dh-move-toggle="${id}"
                                aria-label="${isExpanded ? 'Collapse folder' : 'Expand folder'}">
                                <i class="fa-solid ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px]"></i>
                            </button>

                            <button type="button"
                                data-dh-move-pick="${id}"
                                ${isDisabled ? 'disabled' : ''}
                                title="${dhMoveEscape(dhMovePath(id))}"
                                class="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left
                                    ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}
                                    ${isSelected ? 'text-sky-800' : 'text-slate-700'}">

                                <i class="fa-solid ${isExpanded && hasChildren ? 'fa-folder-open' : 'fa-folder'} shrink-0
                                    ${isSelected ? 'text-sky-600' : 'text-sky-500'}"></i>

                                <span class="min-w-0 flex-1">
                                    <span class="block break-words text-xs font-medium">
                                        ${dhMoveEscape(folder.name)}
                                    </span>
                                    <span class="block break-words text-[10px] text-slate-400">
                                        ${dhMoveEscape(label)}
                                    </span>
                                </span>

                                ${isSelected
                                    ? '<i class="fa-solid fa-circle-check text-sky-600"></i>'
                                    : isDisabled
                                        ? '<i class="fa-solid fa-lock text-[10px] text-slate-400"></i>'
                                        : ''}
                            </button>
                        </div>

                        ${hasChildren && isExpanded
                            ? `<div class="mt-1">
                                ${dhRenderMoveNodes(id, level + 1, blockedIds, currentParentId)}
                            </div>`
                            : ''}
                    </div>
                `;
            });

            return html;
        }

        function dhRenderMoveTree() {
            const blockedIds = dhGetMoveDescendants(dhMoveSourceId);

            const html = dhRenderMoveNodes(
                'root',
                0,
                blockedIds,
                dhMoveSourceParentId
            );

            $folderMoveTree.html(html);
            $folderMoveEmpty.toggleClass('hidden', !!html.trim());

            if (dhMoveSelectedId) {
                const selected = dhMoveTreeMap.byId[dhMoveSelectedId];

                $folderMoveSelected.text(
                    selected ? dhMovePath(dhMoveSelectedId) : 'No destination selected'
                );
            } else {
                $folderMoveSelected.text('No destination selected');
            }

            $folderMoveConfirm.prop('disabled', !dhMoveSelectedId);
        }

        function dhCloseMoveModal() {
            dhMoveSourceId = '';
            dhMoveSourceParentId = '';
            dhMoveUrl = '';
            dhMoveSelectedId = '';
            dhMoveSearchTerm = '';
            dhMoveExpanded = {};

            $folderMoveTarget.val('');
            $folderMoveSearch.val('');
            $folderMoveTree.empty();

            $folderMoveSelected.text('No destination selected');
            $folderMoveSourceName.text('Select a folder');
            $folderMoveConfirm.prop('disabled', true);

            $folderMoveModal.removeClass('flex').addClass('hidden');
        }

        $(document).on('click', '[data-folder-move-btn]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const $ctx = getFolderContext(this);
            if (!$ctx.length) {
                alert('Could not identify the subfolder.');
                return;
            }

            dhMoveSourceId = String($ctx.attr('data-folder-id') || '');
            dhMoveSourceParentId = String($ctx.attr('data-folder-parent-id') || '');
            dhMoveUrl = $ctx.attr('data-folder-move-url') || '';

            if (!dhMoveSourceId || !dhMoveUrl) {
                alert('Subfolder move information is missing.');
                return;
            }

            if (!dhMoveFolders.length) {
                alert('Folder tree data is unavailable. Please refresh the page.');
                return;
            }

            dhBuildMoveTree();

            const source = dhMoveTreeMap.byId[dhMoveSourceId];

            if (!source) {
                alert('The selected folder was not found in the folder tree.');
                return;
            }

            $folderMoveSourceName.text(source.name);
            dhMoveSelectedId = '';
            dhMoveSearchTerm = '';
            dhMoveExpanded = {};

            // Expand the current parent's branch so the existing location is clear.
            if (dhMoveSourceParentId) {
                dhMoveExpanded[dhMoveSourceParentId] = true;
            }

            // Expand top-level branches for easier browsing.
            (dhMoveTreeMap.byParent['root'] || []).forEach(function (root) {
                dhMoveExpanded[String(root.id)] = true;
            });

            $folderMoveTarget.val('');
            $folderMoveSearch.val('');
            $folderMoveForm.attr('action', dhMoveUrl);

            closeFileMenus();

            dhRenderMoveTree();
            $folderMoveModal.removeClass('hidden').addClass('flex');

            setTimeout(function () {
                $folderMoveSearch.trigger('focus');
            }, 50);
        });

        $(document).on('click', '[data-dh-move-toggle]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const id = String($(this).attr('data-dh-move-toggle'));
            dhMoveExpanded[id] = !dhMoveExpanded[id];

            dhRenderMoveTree();
        });

        $(document).on('click', '[data-dh-move-pick]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            if ($(this).prop('disabled')) return;

            dhMoveSelectedId = String($(this).attr('data-dh-move-pick'));
            $folderMoveTarget.val(dhMoveSelectedId);

            // Expand its ancestors so the selected folder's location is visible.
            let current = dhMoveTreeMap.byId[dhMoveSelectedId];
            const visited = new Set();

            while (current && current.parent_id != null) {
                const id = String(current.id);

                if (visited.has(id)) break;
                visited.add(id);

                const parentId = String(current.parent_id);
                dhMoveExpanded[parentId] = true;
                current = dhMoveTreeMap.byId[parentId];
            }

            dhRenderMoveTree();
        });

        $folderMoveSearch.on('input', function () {
            dhMoveSearchTerm = String($(this).val() || '').trim().toLowerCase();
            dhRenderMoveTree();
        });

        $(document).on('click', '[data-dh-folder-move-close]', function (e) {
            e.preventDefault();
            dhCloseMoveModal();
        });

        $folderMoveModal.on('click', function (e) {
            if (e.target === this) dhCloseMoveModal();
        });

        $(document).on('keydown.dhFolderMove', function (e) {
            if (e.key === 'Escape' && !$folderMoveModal.hasClass('hidden')) {
                dhCloseMoveModal();
            }
        });

        $folderMoveForm.on('submit', function (e) {
            const targetId = String($folderMoveTarget.val() || '');

            if (!dhMoveUrl || !targetId || targetId !== dhMoveSelectedId) {
                e.preventDefault();
                alert('Please select a valid destination folder.');
                return;
            }

            const blockedIds = dhGetMoveDescendants(dhMoveSourceId);

            if (
                targetId === dhMoveSourceId ||
                targetId === dhMoveSourceParentId ||
                blockedIds.has(targetId)
            ) {
                e.preventDefault();
                alert('Please choose a different destination folder.');
            }
        });

        // ---------- Drag folders onto other folders to move ----------

        let dhDraggedFolderForDrop = null;
        let dhFolderDropSubmitting = false;

        // Only admins can drag folders.
        if (isAdmin) {
            $('[data-folder-card], [data-folder-row]')
                .attr('draggable', 'true');
        }

        $(document).on(
            'dragstart.dhFolderDrop',
            '[data-folder-card], [data-folder-row]',
            function (e) {
                if (!isAdmin) {
                    e.preventDefault();
                    return;
                }

                const $source = $(this);

                const sourceId = String(
                    $source.attr('data-folder-id') || ''
                );

                const parentId = String(
                    $source.attr('data-folder-parent-id') || ''
                );

                const moveUrl = String(
                    $source.attr('data-folder-move-url') || ''
                );

                // Root folders cannot be moved by the current controller.
                if (!sourceId || !parentId || !moveUrl) {
                    e.preventDefault();
                    return;
                }

                dhBuildMoveTree();

                const blockedIds = dhGetMoveDescendants(sourceId);

                dhDraggedFolderForDrop = {
                    id: sourceId,
                    parentId: parentId,
                    moveUrl: moveUrl,
                    name: String(
                        $source.attr('data-folder-title') ||
                        $source.find('h4').first().text().trim() ||
                        'this folder'
                    ),
                    blockedIds: blockedIds
                };

                dhFolderDropSubmitting = false;

                const nativeEvent = e.originalEvent;

                if (nativeEvent && nativeEvent.dataTransfer) {
                    nativeEvent.dataTransfer.effectAllowed = 'move';

                    nativeEvent.dataTransfer.setData(
                        'application/x-dh-folder-id',
                        sourceId
                    );
                }

                $source.addClass('opacity-50');
            }
        );

        $(document).on(
            'dragend.dhFolderDrop',
            '[data-folder-card], [data-folder-row]',
            function () {
                $(this).removeClass('opacity-50');

                $(
                    '[data-folder-card], [data-folder-row]'
                ).removeClass('dh-folder-drop-target-active');

                dhDraggedFolderForDrop = null;
            }
        );

        // Highlight valid destination folders.
        $(document).on(
            'dragover.dhFolderDrop',
            '[data-folder-card], [data-folder-row]',
            function (e) {
                if (!isAdmin || !dhDraggedFolderForDrop) {
                    return;
                }

                e.preventDefault();

                const targetId = String(
                    $(this).attr('data-folder-id') || ''
                );

                const dragged = dhDraggedFolderForDrop;

                if (
                    !targetId ||
                    targetId === dragged.id ||
                    targetId === dragged.parentId ||
                    dragged.blockedIds.has(targetId)
                ) {
                    $(this).removeClass(
                        'dh-folder-drop-target-active'
                    );
                    return;
                }

                if (e.originalEvent && e.originalEvent.dataTransfer) {
                    e.originalEvent.dataTransfer.dropEffect = 'move';
                }

                $(this).addClass('dh-folder-drop-target-active');
            }
        );

        $(document).on(
            'dragleave.dhFolderDrop',
            '[data-folder-card], [data-folder-row]',
            function (e) {
                if (
                    e.relatedTarget &&
                    $.contains(this, e.relatedTarget)
                ) {
                    return;
                }

                $(this).removeClass('dh-folder-drop-target-active');
            }
        );

        // Move the dragged folder into the dropped-on folder.
        $(document).on(
            'drop.dhFolderDrop',
            '[data-folder-card], [data-folder-row]',
            function (e) {
                const dragged = dhDraggedFolderForDrop;

                if (
                    !isAdmin ||
                    !dragged ||
                    dhFolderDropSubmitting
                ) {
                    return;
                }

                e.preventDefault();
                e.stopPropagation();

                const $target = $(this);

                const targetId = String(
                    $target.attr('data-folder-id') || ''
                );

                const targetName = String(
                    $target.attr('data-folder-title') ||
                    $target.attr('data-folder-name') ||
                    'this folder'
                );

                $target.removeClass('dh-folder-drop-target-active');

                if (!targetId) {
                    alert('Could not identify the destination folder.');
                    return;
                }

                // Dropping a folder onto itself is a no-op.
                if (targetId === dragged.id) {
                    return;
                }

                // A folder cannot be moved into itself or its descendants.
                if (dragged.blockedIds.has(targetId)) {
                    alert(
                        'You cannot move a folder into itself ' +
                        'or one of its own subfolders.'
                    );
                    return;
                }

                // Do not submit when the destination is its current parent.
                if (targetId === dragged.parentId) {
                    return;
                }

                if (
                    !$folderMoveForm.length ||
                    !$folderMoveTarget.length
                ) {
                    alert('The folder move form was not found. Refresh the page.');
                    return;
                }

                dhOpenDragMoveConfirm({
                    type: 'folder',
                    title: 'Move Folder?',
                    description: 'Move folder "' + dragged.name + '" into "' +
                        targetName + '"?',
                    destination: targetName
                }, function () {
                    // Reuse the existing folder move form and validation.
                    dhMoveSourceId = dragged.id;
                    dhMoveSourceParentId = dragged.parentId;
                    dhMoveUrl = dragged.moveUrl;
                    dhMoveSelectedId = targetId;

                    $folderMoveTarget.val(targetId);
                    $folderMoveForm.attr('action', dragged.moveUrl);

                    // Prevent another folder drop from submitting while pending.
                    dhFolderDropSubmitting = true;

                    $folderMoveForm[0].requestSubmit();
                });
            }
        );

        $(document).on('click', '[data-file-trash]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const $ctx = getFileContext(this);
            const title = $ctx.data('file-title') || 'this file';

            pendingFileTrashUrl = $ctx.data('trash-url') || '';
            $fileTrashText.text(`You are about to move "${title}" to trash.`);
            closeFileMenus();
            $fileTrashModal.removeClass('hidden').addClass('flex');
        });

        $(document).on('click', '[data-folder-rename]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const $ctx = getFolderContext(this);
            pendingFolderRenameUrl = $ctx.data('folder-rename-url') || '';
            $folderRenameInput.val($ctx.data('folder-title') || '');
            closeFileMenus();
            $folderRenameModal.removeClass('hidden').addClass('flex');
            setTimeout(() => $folderRenameInput.trigger('focus'), 50);
        });

        $(document).on('click', '[data-folder-trash]', function (e) {
            e.preventDefault();
            e.stopPropagation();

            const $ctx = getFolderContext(this);
            const title = $ctx.data('folder-title') || 'this folder';

            pendingFolderTrashUrl = $ctx.data('folder-trash-url') || '';
            $folderTrashText.text(`You are about to move "${title}" to trash.`);
            closeFileMenus();
            $folderTrashModal.removeClass('hidden').addClass('flex');
        });

        $(document).off('click.dhDel').on('click.dhDel', '.dh-del', function () {
            const id = $(this).data('id');
            if (!id) return;

            if (!confirm('Delete this file?')) return;

            $.ajax({
                url: `/admin/document-hub/attachments/${id}`,
                type: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content')
                }
            })
                .done(function (res) {
                    if (!res || !res.ok) return;

                    $(`.dh-file-item[data-att-id="${id}"]`).remove();
                    $(`[data-file-card][data-att-id="${id}"]`).remove();
                    $(`[data-file-row][data-att-id="${id}"]`).remove();

                    closeViewerModal();

                    if (!$('[data-file-card]').length && !$('[data-file-row]').length) {
                        window.location.reload();
                    }
                })
                .fail(function (xhr) {
                    console.error(xhr);
                    alert('Failed to delete file.');
                });
        });
    }

    const $gridBtn = $('#dh-grid-view-btn');
    const $listBtn = $('#dh-list-view-btn');
    const $gridWrap = $('#dh-grid-wrap');
    const $listWrap = $('#dh-list-wrap');

    const $foldersGridWrap = $('#dh-folders-grid-wrap');
    const $foldersListWrap = $('#dh-folders-list-wrap');

    function setFileView(view) {
        if (view === 'list') {
            $gridWrap.addClass('hidden');
            $listWrap.removeClass('hidden');

            if ($foldersGridWrap.length) $foldersGridWrap.addClass('hidden');
            if ($foldersListWrap.length) $foldersListWrap.removeClass('hidden');

            $gridBtn.removeClass('is-active');
            $listBtn.addClass('is-active');
        } else {
            $listWrap.addClass('hidden');
            $gridWrap.removeClass('hidden');

            if ($foldersListWrap.length) $foldersListWrap.addClass('hidden');
            if ($foldersGridWrap.length) $foldersGridWrap.removeClass('hidden');

            $listBtn.removeClass('is-active');
            $gridBtn.addClass('is-active');
        }

        localStorage.setItem('dhFileView', view);
    }

    $gridBtn.on('click', function () {
        setFileView('grid');
    });

    $listBtn.on('click', function () {
        setFileView('list');
    });

    setFileView(localStorage.getItem('dhFileView') || 'grid');

    let activeFileMenu = null;
    let activeFileTrigger = null;

    function moveMenuToBody($menu, $anchor, $context) {
        if (!$menu || !$menu.length) return;

        if (!$menu.data('menu-home')) {
            $menu.data('menu-home', $anchor[0]);
        }

        if ($context && $context.length) {
            $menu.data('menu-context', $context[0]);
        }

        if (!$menu.parent().is('body')) {
            $('body').append($menu);
        }
    }

    function restoreMenuHome($menu) {
        if (!$menu || !$menu.length) return;

        const home = $menu.data('menu-home');
        if (home && !$menu.parent().is($(home))) {
            $(home).append($menu);
        }

        $menu.removeData('menu-context');
    }

    function closeFileMenus() {
        $('[data-file-menu], [data-folder-menu]').each(function () {
            const $menu = $(this);

            $menu.addClass('hidden').css({
                top: '',
                left: '',
                right: '',
                bottom: '',
                visibility: '',
                pointerEvents: '',
                zIndex: ''
            });

            restoreMenuHome($menu);
        });

        $('.dh-drive-file-card').removeClass('menu-open');
        $('.dh-list-row-menu-open').removeClass('dh-list-row-menu-open');
        $('.dh-menu-open-cell').removeClass('dh-menu-open-cell');
        $('.dh-menu-open-anchor').removeClass('dh-menu-open-anchor');
        $('#dh-folders-box, #dh-files-box').removeClass('dh-box-menu-open');

        activeFileMenu = null;
        activeFileTrigger = null;
    }

    function positionFileMenu($trigger, $menu) {
        if (!$trigger.length || !$menu.length) return;

        const gap = 8;
        const pad = 10;
        const triggerRect = $trigger[0].getBoundingClientRect();

        $menu.css({
            position: 'fixed',
            top: '0px',
            left: '0px',
            right: 'auto',
            bottom: 'auto',
            visibility: 'hidden',
            pointerEvents: 'none'
        });

        const menuRect = $menu[0].getBoundingClientRect();
        const menuWidth = menuRect.width;
        const menuHeight = menuRect.height;
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        // Default: open directly below button, right-aligned to button
        let left = triggerRect.right - menuWidth;
        let top = triggerRect.bottom + gap;

        // Clamp horizontally
        if (left < pad) left = pad;
        if (left + menuWidth > vw - pad) {
            left = vw - menuWidth - pad;
        }

        // If no space below, open upward
        if (top + menuHeight > vh - pad) {
            top = triggerRect.top - menuHeight - gap;
        }

        // Final vertical clamp
        if (top < pad) top = pad;
        if (top + menuHeight > vh - pad) {
            top = Math.max(pad, vh - menuHeight - pad);
        }

        $menu.css({
            left: `${left}px`,
            top: `${top}px`,
            right: 'auto',
            bottom: 'auto',
            visibility: '',
            pointerEvents: ''
        });
    }
    
    function openListAnchorMenu($anchor, $menu) {
        if (!$anchor.length || !$menu.length) return;

        const $cell = $anchor.closest('.dh-list-action-cell');
        const $row = $anchor.closest('tr');
        const $box = $anchor.closest('#dh-folders-box, #dh-files-box');

        $('.dh-list-row-menu-open').removeClass('dh-list-row-menu-open');
        $('.dh-menu-open-cell').removeClass('dh-menu-open-cell');
        $('.dh-menu-open-anchor').removeClass('dh-menu-open-anchor');
        $('#dh-folders-box, #dh-files-box').removeClass('dh-box-menu-open');

        $row.addClass('dh-list-row-menu-open');
        $cell.addClass('dh-menu-open-cell');
        $anchor.addClass('dh-menu-open-anchor');

        if ($box.length) {
            $box.addClass('dh-box-menu-open');
        }

        // Move the list menu to body to prevent container clipping.
        moveMenuToBody($menu, $anchor, $row);

        $menu.removeClass('hidden').css({
            position: 'fixed',
            top: '0px',
            left: '0px',
            right: 'auto',
            bottom: 'auto',
            visibility: 'hidden',
            pointerEvents: 'none',
            zIndex: 9999
        });

        // Use the actual three-dot button as the positioning anchor.
        const $trigger = $anchor.find(
            '[data-file-menu-toggle], [data-folder-menu-toggle]'
        ).first();

        if (!$trigger.length) {
            closeFileMenus();
            return;
        }

        positionFileMenu($trigger, $menu);

        $menu.css({
            visibility: '',
            pointerEvents: ''
        });

        activeFileMenu = $menu;
        activeFileTrigger = $trigger;
    }

    function getFolderContext(el) {
        const $direct = $(el).closest('[data-folder-card], [data-folder-row]');
        if ($direct.length) return $direct;

        const $menu = $(el).closest('[data-folder-menu]');
        if ($menu.length) {
            const ctx = $menu.data('menu-context');
            if (ctx) {
                return $(ctx);
            }
        }

        return $();
    }

    function getFileContext(el) {
        const $direct = $(el).closest('[data-file-card], [data-file-row]');
        if ($direct.length) return $direct;

        const $menu = $(el).closest('[data-file-menu]');
        if ($menu.length) {
            const ctx = $menu.data('menu-context');
            if (ctx) {
                return $(ctx);
            }
        }

        return $();
    }

    $(document).on('click', '[data-folder-menu-toggle]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $btn = $(this);
        const $anchor = $btn.closest('.dh-file-menu-anchor, .dh-list-action-anchor');
        const $menu = $anchor.find('[data-folder-menu]').first();
        const $context = $btn.closest('[data-folder-card], [data-folder-row]');
        const isListAnchor = $anchor.hasClass('dh-list-action-anchor');

        const isSameMenuOpen =
            activeFileMenu &&
            activeFileMenu.length &&
            $menu[0] === activeFileMenu[0] &&
            !$menu.hasClass('hidden');

        closeFileMenus();

        if (isSameMenuOpen) return;
        if (!$menu.length) return;

        if (isListAnchor) {
            openListAnchorMenu($anchor, $menu);
            return;
        }

        moveMenuToBody($menu, $anchor, $context);
        $menu.removeClass('hidden');

        requestAnimationFrame(() => {
            positionFileMenu($btn, $menu);
            activeFileMenu = $menu;
            activeFileTrigger = $btn;
        });
    });

    $(document).on('click', '[data-file-menu-toggle]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $btn = $(this);
        const $anchor = $btn.closest('.dh-file-menu-anchor, .dh-list-action-anchor');
        const $menu = $anchor.find('[data-file-menu]').first();
        const $context = $btn.closest('[data-file-card], [data-file-row]');
        const $card = $btn.closest('.dh-drive-file-card');
        const isListAnchor = $anchor.hasClass('dh-list-action-anchor');

        const isSameMenuOpen =
            activeFileMenu &&
            activeFileMenu.length &&
            $menu[0] === activeFileMenu[0] &&
            !$menu.hasClass('hidden');

        closeFileMenus();

        if (isSameMenuOpen) return;
        if (!$menu.length) return;

        if (isListAnchor) {
            openListAnchorMenu($anchor, $menu);
            return;
        }

        if ($card.length) {
            $card.addClass('menu-open');
        }

        moveMenuToBody($menu, $anchor, $context);
        $menu.removeClass('hidden');

        requestAnimationFrame(() => {
            positionFileMenu($btn, $menu);
            activeFileMenu = $menu;
            activeFileTrigger = $btn;
        });
    });

    $(document).on('click', function (e) {
        if (
            !$(e.target).closest(
                '[data-file-menu], [data-file-menu-toggle], [data-folder-menu], [data-folder-menu-toggle], .dh-list-action-cell, .dh-list-action-anchor'
            ).length
        ) {
            closeFileMenus();
        }
    });

    $(document).on('click', '.dh-list-action-cell, .dh-list-action-anchor, [data-file-menu], [data-folder-menu]', function (e) {
        e.stopPropagation();
    });

    $(window).on('resize scroll', function () {
        if (
            !activeFileMenu ||
            !activeFileTrigger ||
            !activeFileMenu.length ||
            !activeFileTrigger.length
        ) {
            return;
        }

        // Reposition grid and list menus against their actual trigger.
        positionFileMenu(activeFileTrigger, activeFileMenu);
    });

    $(document).on('click', '[data-folder-card]', function (e) {
        if ($(e.target).closest('button, a').length) return;

        const url = $(this).data('folder-url');
        if (!url) return;

        window.location.href = url;
    });

    const $folderRenameModal = $('#dh-folder-rename-modal');
    const $folderRenameForm = $('#dh-folder-rename-form');
    const $folderRenameInput = $('#dh-folder-rename-input');
    const $folderRenameName = $('#dh-folder-rename-name');

    let pendingFolderRenameUrl = '';

    function closeFolderRenameModal() {
        pendingFolderRenameUrl = '';
        $folderRenameInput.val('');
        $folderRenameModal.removeClass('flex').addClass('hidden');
    }



    $(document).on('click', '[data-dh-folder-rename-close]', function (e) {
        e.preventDefault();
        closeFolderRenameModal();
    });

    $folderRenameModal.on('click', function (e) {
        if (e.target === this) closeFolderRenameModal();
    });

    $('#dh-folder-rename-confirm').on('click', function (e) {
        e.preventDefault();

        const newName = ($folderRenameInput.val() || '').trim();
        if (!newName || !pendingFolderRenameUrl) return;

        $folderRenameForm.attr('action', pendingFolderRenameUrl);
        $folderRenameName.val(newName);
        closeFolderRenameModal();
        $folderRenameForm.trigger('submit');
    });

    const $folderTrashModal = $('#dh-folder-trash-modal');
    const $folderTrashForm = $('#dh-folder-trash-form');
    const $folderTrashText = $('#dh-folder-trash-text');

    let pendingFolderTrashUrl = '';

    function closeFolderTrashModal() {
        pendingFolderTrashUrl = '';
        $folderTrashModal.removeClass('flex').addClass('hidden');
    }



    $(document).on('click', '[data-dh-folder-trash-close]', function (e) {
        e.preventDefault();
        closeFolderTrashModal();
    });

    $folderTrashModal.on('click', function (e) {
        if (e.target === this) closeFolderTrashModal();
    });

    $('#dh-folder-trash-confirm').on('click', function (e) {
        e.preventDefault();
        if (!pendingFolderTrashUrl) return;

        $folderTrashForm.attr('action', pendingFolderTrashUrl);
        closeFolderTrashModal();
        $folderTrashForm.trigger('submit');
    });

    const $folderInfoModal = $('#dh-folder-info-modal');

    function closeFolderInfoModal() {
        $folderInfoModal.removeClass('flex').addClass('hidden');
    }

    $(document).on('click', '[data-folder-info]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $ctx = getFolderContext(this);

        $('#dh-folder-info-name').text($ctx.data('folder-title') || '—');
        $('#dh-folder-info-date').text($ctx.data('folder-created') || '—');
        $('#dh-folder-info-remarks').text($ctx.data('folder-remarks') || '—');

        closeFileMenus();
        $folderInfoModal.removeClass('hidden').addClass('flex');
    });

    $(document).on('click', '[data-dh-folder-info-close]', function (e) {
        e.preventDefault();
        closeFolderInfoModal();
    });

    $folderInfoModal.on('click', function (e) {
        if (e.target === this) closeFolderInfoModal();
    });

    const $descriptionModal = $('#dh-description-modal');
    const $descriptionInput = $('#dh-description-input');
    const $descriptionFileName = $('#dh-description-file-name');
    const $descriptionSave = $('#dh-description-save');
    const $descriptionClose = $('#dh-description-close');
    const $descriptionCancel = $('#dh-description-cancel');

    let activeDescriptionContext = null;
    let activeDescriptionUrl = '';

    function openDescriptionModal($ctx, descriptionUrl, currentDescription, fileTitle) {
        activeDescriptionContext = $ctx;
        activeDescriptionUrl = descriptionUrl || '';

        $descriptionInput.val(currentDescription || '');
        $descriptionFileName.text(fileTitle ? ('File: ' + fileTitle) : '');
        $descriptionModal.removeClass('hidden').addClass('flex');

        setTimeout(() => {
            $descriptionInput.trigger('focus');
        }, 30);
    }

    function closeDescriptionModal() {
        $descriptionModal.removeClass('flex').addClass('hidden');
        $descriptionInput.val('');
        $descriptionFileName.text('');
        activeDescriptionContext = null;
        activeDescriptionUrl = '';
    }



    $descriptionClose.on('click', function () {
        closeDescriptionModal();
    });

    $descriptionCancel.on('click', function () {
        closeDescriptionModal();
    });

    $descriptionModal.on('click', function (e) {
        if (e.target === this) {
            closeDescriptionModal();
        }
    });

    $descriptionSave.on('click', function () {
        if (!activeDescriptionContext || !activeDescriptionUrl) {
            closeDescriptionModal();
            return;
        }

        const newDescription = String($descriptionInput.val() || '');

        $.ajax({
            url: activeDescriptionUrl,
            method: 'PATCH',
            data: {
                description: newDescription,
                _token: $('meta[name="csrf-token"]').attr('content')
            }
        }).done(function (res) {
            if (!res || !res.ok) {
                alert('Failed to update description.');
                return;
            }

            const cleanValue = String(res.description || '').trim();
            const $ctx = activeDescriptionContext;

            if (!$ctx || !$ctx.length) {
                closeDescriptionModal();
                return;
            }

            const attId = String($ctx.attr('data-att-id') || '').trim();
            if (!attId) {
                closeDescriptionModal();
                return;
            }

            // update both grid card + list row with same attachment id
            const $allTargets = $(
                `[data-file-card][data-att-id="${attId}"], [data-file-row][data-att-id="${attId}"]`
            );

            $allTargets.each(function () {
                const $target = $(this);

                $target.attr('data-file-description', cleanValue);
                $target.data('file-description', cleanValue);

                let $text = $target.find('[data-file-description-text]').first();
                const $holder = $target.find('[data-file-description-holder]').first();

                if (cleanValue) {
                    if ($text.length) {
                        $text
                            .removeClass('text-slate-400 italic')
                            .addClass($target.is('[data-file-row]') ? 'text-slate-500' : 'text-slate-500')
                            .text(cleanValue);
                    } else if ($holder.length) {
                        const textClass = $target.is('[data-file-row]')
                            ? 'text-[11px] text-slate-500 break-words'
                            : 'text-[12px] text-slate-500';

                        $holder.html(`<p class="${textClass}" data-file-description-text></p>`);
                        $holder.find('[data-file-description-text]').text(cleanValue);
                    }
                } else {
                    const emptyClass = $target.is('[data-file-row]')
                        ? 'text-[11px] text-slate-400 italic'
                        : 'text-[12px] text-slate-400 italic';

                    if ($holder.length) {
                        $holder.html(`<p class="${emptyClass}" data-file-description-text>No description</p>`);
                    }
                }
            });

            closeDescriptionModal();
        }).fail(function (xhr) {
            console.error(xhr);
            alert('Failed to update description.');
        });
    });

    $(document).on('keydown', function (e) {
        if (e.key === 'Escape' && $descriptionModal.hasClass('flex')) {
            closeDescriptionModal();
        }
    });

    $(document).on('click', '[data-file-preview]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $ctx = getFileContext(this);
        if (!$ctx.length) return;

        // Clicking Open inside the three-dot menu must always open the file.
        const isMenuOpenAction = $(this).closest('[data-file-menu]').length > 0;

        if (!isMenuOpenAction && dhToggleSelectedFile($ctx)) {
            return;
        }

        closeFileMenus();
        openSingleFileViewer($ctx);
    });

    $('#dh-file-search').on('input', function () {
        const term = ($(this).val() || '').trim().toLowerCase();

        $('[data-folder-card], [data-file-card], [data-folder-row], [data-file-row]').each(function () {
            const folderName = String($(this).data('folder-name') || '').toLowerCase();
            const fileName = String($(this).data('file-name') || '').toLowerCase();
            const name = folderName || fileName;

            $(this).toggleClass('hidden', !!term && !name.includes(term));
        });
    });

    $(document).on('click', '[data-folder-row]', function (e) {
        if ($(e.target).closest('button, a, .dh-list-action-cell, .dh-list-action-anchor, [data-folder-menu], [data-folder-menu-toggle]').length) return;

        const url = $(this).data('folder-url');
        if (!url) return;

        window.location.href = url;
    });

    const $fileRenameModal = $('#dh-file-rename-modal');
    const $fileRenameForm = $('#dh-file-rename-form');
    const $fileRenameInput = $('#dh-file-rename-input');
    const $fileRenameName = $('#dh-file-rename-name');

    let pendingFileRenameUrl = '';

    function closeFileRenameModal() {
        pendingFileRenameUrl = '';
        $fileRenameInput.val('');
        $fileRenameModal.removeClass('flex').addClass('hidden');
    }



    $(document).on('click', '[data-dh-file-rename-close]', function (e) {
        e.preventDefault();
        closeFileRenameModal();
    });

    $fileRenameModal.on('click', function (e) {
        if (e.target === this) closeFileRenameModal();
    });

    $('#dh-file-rename-confirm').on('click', function (e) {
        e.preventDefault();

        const newName = ($fileRenameInput.val() || '').trim();
        if (!newName || !pendingFileRenameUrl) return;

        $fileRenameForm.attr('action', pendingFileRenameUrl);
        $fileRenameName.val(newName);
        closeFileRenameModal();
        $fileRenameForm.trigger('submit');
    });

    $(document).on('click', '[data-file-share]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $ctx = getFileContext(this);
        const shareUrl = $ctx.data('share-url');

        if (!shareUrl) return;

        closeFileMenus();

        $.ajax({
            url: shareUrl,
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content')
            }
        }).done(function (res) {
            if (!res || !res.share_url) {
                alert('Share link was not returned.');
                return;
            }

            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(res.share_url)
                    .then(() => alert('Share link copied'))
                    .catch(() => alert(res.share_url));
            } else {
                alert(res.share_url);
            }
        }).fail(function (xhr) {
            console.error(xhr);
            alert('Failed to generate share link.');
        });
    });

    // ---------- Bulk file selection ----------
    let dhFileSelectionMode = false;
    const dhSelectedFileIds = new Set();

    const $dhSelectionToggle = $('#dh-toggle-file-selection');
    const $dhBulkToolbar = $('#dh-bulk-file-toolbar');
    const $dhBulkCount = $('#dh-bulk-file-count');
    const $dhMoveSelected = $('#dh-move-selected-files');

    function dhUpdateBulkSelectionUI() {
        const count = dhSelectedFileIds.size;

        $dhBulkCount.text(count);
        $dhBulkToolbar.toggleClass('hidden', !dhFileSelectionMode);
        $dhBulkToolbar.toggleClass('flex', dhFileSelectionMode);
        $dhMoveSelected.prop('disabled', count === 0);

        $dhSelectionToggle.find('span').text(
            dhFileSelectionMode ? 'Cancel selection' : 'Select files'
        );

        $dhSelectionToggle.find('i').attr(
            'class',
            dhFileSelectionMode
                ? 'fa-solid fa-xmark'
                : 'fa-solid fa-arrow-pointer'
        );

        $('[data-file-card], [data-file-row]').each(function () {
            const $item = $(this);
            const id = String($item.attr('data-att-id') || '');
            const selected = dhSelectedFileIds.has(id);

            $item.toggleClass('dh-bulk-file-selected', selected);
            $item.toggleClass('cursor-pointer', dhFileSelectionMode);
        });
    }

    $dhSelectionToggle.on('click', function () {
        dhFileSelectionMode = !dhFileSelectionMode;

        if (!dhFileSelectionMode) {
            dhSelectedFileIds.clear();
        }

        dhUpdateBulkSelectionUI();
    });

    $('#dh-select-all-files').on('click', function () {
        if (!dhFileSelectionMode) return;

        $('[data-file-card]').each(function () {
            const id = String($(this).attr('data-att-id') || '');
            if (id) dhSelectedFileIds.add(id);
        });

        dhUpdateBulkSelectionUI();
    });

    $('#dh-clear-selected-files').on('click', function () {
        dhSelectedFileIds.clear();
        dhUpdateBulkSelectionUI();
    });

    const $fileMoveModal = $('#dh-file-move-modal');
    const $fileMoveForm = $('#dh-file-move-form');
    const $fileMoveFolderId = $('#dh-file-move-folder-id');
    const $fileMoveSearch = $('#dh-file-move-search');
    const $fileMoveTree = $('#dh-file-move-tree');
    const $fileMoveEmpty = $('#dh-file-move-empty');
    const $fileMoveSelectedLabel = $('#dh-file-move-selected-label');
    const $fileMoveClear = $('#dh-file-move-clear');

    const $folderMoveModal = $('#dh-folder-move-modal');

    let pendingFileMoveUrl = '';
    let pendingBulkFileMove = false;
    let selectedMoveFolderId = '';
    let moveTreeData = [];
    let moveTreeState = {
        expanded: {},
        term: ''
    };

    function getMoveTreeData() {
        if (!$fileMoveTree.length) return [];

        const raw = $fileMoveTree.attr('data-folder-tree') || '[]';

        try {
            return JSON.parse(raw);
        } catch (err) {
            console.error('Invalid move tree data:', err);
            return [];
        }
    }

    function buildMoveTree(items) {
        const byParent = {};
        const byId = {};

        (items || []).forEach(function (item) {
            const id = String(item.id);
            const parentId = item.parent_id == null ? 'root' : String(item.parent_id);

            byId[id] = item;

            if (!byParent[parentId]) byParent[parentId] = [];
            byParent[parentId].push(item);
        });

        Object.keys(byParent).forEach(function (key) {
            byParent[key].sort(function (a, b) {
                return String(a.name || '').localeCompare(String(b.name || ''));
            });
        });

        return { byParent, byId };
    }

    function getMoveDescendantIds(folderId, treeMap) {
        const ids = [];
        const children = (treeMap.byParent[String(folderId)] || []);

        children.forEach(function (child) {
            ids.push(String(child.id));
            ids.push.apply(ids, getMoveDescendantIds(child.id, treeMap));
        });

        return ids;
    }

    function folderMatchesMoveSearch(folder, treeMap, term) {
        if (!term) return true;

        const own = String(folder.name || '').toLowerCase().includes(term);
        if (own) return true;

        const children = treeMap.byParent[String(folder.id)] || [];
        return children.some(function (child) {
            return folderMatchesMoveSearch(child, treeMap, term);
        });
    }

    function escapeMoveHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function renderMoveTreeNodes(parentId, level, treeMap, blockedIds) {
        const children = treeMap.byParent[parentId] || [];
        const term = moveTreeState.term;
        let html = '';

        children.forEach(function (folder) {
            if (!folderMatchesMoveSearch(folder, treeMap, term)) return;

            const id = String(folder.id);
            const childList = treeMap.byParent[id] || [];
            const hasChildren = childList.length > 0;
            const isExpanded = term ? true : !!moveTreeState.expanded[id];
            const isSelected = selectedMoveFolderId === id;
            const isBlocked = blockedIds.has(id);

            html += `
            <div class="dh-move-tree-node ${isSelected ? 'is-selected' : ''} ${isBlocked ? 'is-disabled' : ''}" data-move-node="${id}">
                <div class="flex items-center gap-2">
                    ${hasChildren ? `
                        <button type="button"
                            class="dh-move-tree-toggle"
                            data-move-toggle="${id}"
                            aria-label="${isExpanded ? 'Collapse' : 'Expand'}">
                            <i class="fa-solid ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px]"></i>
                        </button>
                    ` : `<span class="dh-move-tree-spacer"></span>`}

                    <button type="button"
                        class="dh-move-tree-btn"
                        data-move-pick="${id}"
                        ${isBlocked ? 'disabled' : ''}>
                        <span class="dh-move-tree-left">
                            <i class="fa-solid fa-folder text-sky-500 text-[13px] shrink-0"></i>
                            <span class="min-w-0">
                                <span class="dh-move-tree-title block">${escapeMoveHtml(folder.name)}</span>
                                <span class="dh-move-tree-meta block">
                                    ${level === 0 ? 'Main folder' : 'Subfolder'}
                                    ${folder.is_current ? ' • Current folder' : ''}
                                </span>
                            </span>
                        </span>

                        <span class="dh-move-tree-check">
                            <i class="fa-solid fa-check text-[10px]"></i>
                        </span>
                    </button>
                </div>

                ${hasChildren && isExpanded ? `
                    <div class="dh-move-tree-children mt-2">
                        ${renderMoveTreeNodes(id, level + 1, treeMap, blockedIds)}
                    </div>
                ` : ''}
            </div>
        `;
        });

        return html;
    }

    function renderFileMoveTree() {
        moveTreeData = getMoveTreeData();

        const treeMap = buildMoveTree(moveTreeData);
        const blockedIds = new Set();

        const currentFolderNode = moveTreeData.find(function (item) {
            return !!item.is_current;
        });

        if (currentFolderNode) {
            // Don't offer the folder we're already viewing as a destination.
            // Its descendants are valid destinations for files.
            blockedIds.add(String(currentFolderNode.id));
        }

        const html = renderMoveTreeNodes('root', 0, treeMap, blockedIds);

        $fileMoveTree.html(html);
        $fileMoveEmpty.toggleClass('hidden', !!html.trim());

        const selectedItem = moveTreeData.find(function (item) {
            return String(item.id) === String(selectedMoveFolderId);
        });

        if (selectedItem) {
            $fileMoveSelectedLabel
                .removeClass('text-slate-400 italic')
                .addClass('text-slate-700 not-italic')
                .text(selectedItem.name);
            $fileMoveClear.removeClass('hidden');
        } else {
            $fileMoveSelectedLabel
                .removeClass('text-slate-700 not-italic')
                .addClass('text-slate-400 italic')
                .text('No folder selected');
            $fileMoveClear.addClass('hidden');
        }
    }

    function openParentsForMoveItem(folderId) {
        const items = getMoveTreeData();
        const byId = {};

        items.forEach(function (item) {
            byId[String(item.id)] = item;
        });

        let current = byId[String(folderId)];

        while (current && current.parent_id != null) {
            moveTreeState.expanded[String(current.parent_id)] = true;
            current = byId[String(current.parent_id)];
        }
    }

    function closeFileMoveModal(options) {
        const opts = options || {};
        const preserveFormValue = !!opts.preserveFormValue;

        pendingFileMoveUrl = '';
        selectedMoveFolderId = '';
        moveTreeState.term = '';
        moveTreeState.expanded = {};
        $fileMoveSearch.val('');

        if (!preserveFormValue) {
            $fileMoveFolderId.val('');
        }

        $fileMoveModal.removeClass('flex').addClass('hidden');
        $fileMoveTree.empty();
        $fileMoveEmpty.addClass('hidden');
        $fileMoveSelectedLabel
            .removeClass('text-slate-700 not-italic')
            .addClass('text-slate-400 italic')
            .text('No folder selected');
        $fileMoveClear.addClass('hidden');
    }

    $(document).on('click', '[data-dh-file-move-close]', function (e) {
        e.preventDefault();
        closeFileMoveModal();
    });

    $fileMoveModal.on('click', function (e) {
        if (e.target === this) closeFileMoveModal();
    });

    $(document).on('click', '[data-move-toggle]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const id = String($(this).attr('data-move-toggle'));
        moveTreeState.expanded[id] = !moveTreeState.expanded[id];
        renderFileMoveTree();
    });

    $(document).on('click', '[data-move-pick]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $btn = $(this);
        if ($btn.is(':disabled')) return;

        selectedMoveFolderId = String($btn.attr('data-move-pick') || '');
        $fileMoveFolderId.val(selectedMoveFolderId);
        openParentsForMoveItem(selectedMoveFolderId);
        renderFileMoveTree();
    });

    $fileMoveSearch.on('input', function () {
        moveTreeState.term = String($(this).val() || '').trim().toLowerCase();
        renderFileMoveTree();
    });

    $fileMoveClear.on('click', function (e) {
        e.preventDefault();
        selectedMoveFolderId = '';
        $fileMoveFolderId.val('');
        renderFileMoveTree();
    });

    $('#dh-file-move-confirm').on('click', function (e) {
        e.preventDefault();

        if (!selectedMoveFolderId || !pendingFileMoveUrl) {
            alert('Please select a destination folder.');
            return;
        }

        const isBulkMove = pendingBulkFileMove;

        // Set the destination and form action for both move types.
        $fileMoveForm.attr('action', pendingFileMoveUrl);
        $fileMoveFolderId.val(selectedMoveFolderId);

        // Remove any previously generated bulk ID fields.
        $fileMoveForm.find('[data-bulk-attachment-id]').remove();

        if (isBulkMove) {
            if (!dhSelectedFileIds || dhSelectedFileIds.size === 0) {
                alert('Please select at least one file.');
                return;
            }

            dhSelectedFileIds.forEach(function (id) {
                $('<input>', {
                    type: 'hidden',
                    name: 'attachment_ids[]',
                    value: id,
                    'data-bulk-attachment-id': '1'
                }).appendTo($fileMoveForm);
            });
        }

        // Reset the mode before closing the modal.
        pendingBulkFileMove = false;

        closeFileMenus();
        closeFileMoveModal({ preserveFormValue: true });

        // Submit the existing form to the selected route.
        $fileMoveForm.trigger('submit');
    });

    const $fileTrashModal = $('#dh-file-trash-modal');
    const $fileTrashForm = $('#dh-file-trash-form');
    const $fileTrashText = $('#dh-file-trash-text');

    let pendingFileTrashUrl = '';

    function closeFileTrashModal() {
        pendingFileTrashUrl = '';
        $fileTrashModal.removeClass('flex').addClass('hidden');
    }



    $(document).on('click', '[data-dh-file-trash-close]', function (e) {
        e.preventDefault();
        closeFileTrashModal();
    });

    $fileTrashModal.on('click', function (e) {
        if (e.target === this) closeFileTrashModal();
    });

    $('#dh-file-trash-confirm').on('click', function (e) {
        e.preventDefault();
        if (!pendingFileTrashUrl) return;

        $fileTrashForm.attr('action', pendingFileTrashUrl);
        closeFileTrashModal();
        $fileTrashForm.trigger('submit');
    });

    const $fileInfoModal = $('#dh-file-info-modal');

    function closeFileInfoModal() {
        $fileInfoModal.removeClass('flex').addClass('hidden');
    }

    $(document).on('click', '[data-file-info]', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $ctx = getFileContext(this);

        $('#dh-file-info-name').text($ctx.data('file-title') || '—');
        $('#dh-file-info-type').text($ctx.data('file-type') || '—');
        $('#dh-file-info-size').text($ctx.data('file-size') || '—');
        $('#dh-file-info-date').text($ctx.data('file-created') || '—');
        $('#dh-file-info-description').text($ctx.data('file-description') || '—');

        closeFileMenus();
        $fileInfoModal.removeClass('hidden').addClass('flex');
    });

    $(document).on('click', '[data-dh-file-info-close]', function (e) {
        e.preventDefault();
        closeFileInfoModal();
    });

    $fileInfoModal.on('click', function (e) {
        if (e.target === this) closeFileInfoModal();
    });

    $(document).on('keydown', function (e) {
        if (e.key === 'Escape') {
            closeFileMenus();
            closeFileRenameModal();
            closeFileMoveModal();
            closeFileTrashModal();
            closeFileInfoModal();
        }
    });

    // ---------- Drag files onto subfolders to move ----------

    let dhDraggedAttachment = null;
    let dhFileMoveSubmitting = false;

    // Make existing file cards and rows draggable.
    if (isAdmin) {
        $('[data-file-card], [data-file-row]').attr('draggable', 'true');
    }

    $(document).on(
        'dragstart.dhFileMove',
        '[data-file-card], [data-file-row]',
        function (e) {
            if (!isAdmin) {
                e.preventDefault();
                return;
            }

            const $file = $(this);
            const attachmentId = String($file.attr('data-att-id') || '');
            const moveUrl = String(
                $file.attr('data-move-url') || ''
            );

            if (!attachmentId || !moveUrl) {
                e.preventDefault();
                return;
            }

            dhDraggedAttachment = {
                id: attachmentId,
                moveUrl: moveUrl,
                sourceFolderId: String(
                    $file.attr('data-file-folder-id') || ''
                ),
                name: String(
                    $file.attr('data-file-title') ||
                    $file.find('.dh-drive-file-name').text().trim() ||
                    'this file'
                )
            };

            const originalEvent = e.originalEvent;

            if (originalEvent && originalEvent.dataTransfer) {
                originalEvent.dataTransfer.effectAllowed = 'move';
                originalEvent.dataTransfer.setData(
                    'application/x-dh-attachment-id',
                    attachmentId
                );
            }

            $file.addClass('opacity-50');
        }
    );

    $(document).on(
        'dragend.dhFileMove',
        '[data-file-card], [data-file-row]',
        function () {
            $(this).removeClass('opacity-50');
            $('[data-folder-card], [data-folder-row]')
                .removeClass('dh-drop-target-active');

            dhDraggedAttachment = null;
        }
    );

    // Highlight valid subfolder targets while dragging a file.
    $(document).on(
        'dragover.dhFileMove',
        '[data-folder-card], [data-folder-row]',
        function (e) {
            if (!isAdmin || !dhDraggedAttachment) return;

            e.preventDefault();

            if (e.originalEvent && e.originalEvent.dataTransfer) {
                e.originalEvent.dataTransfer.dropEffect = 'move';
            }

            $(this).addClass('dh-drop-target-active');
        }
    );

    $(document).on(
        'dragleave.dhFileMove',
        '[data-folder-card], [data-folder-row]',
        function (e) {
            if (
                e.relatedTarget &&
                $.contains(this, e.relatedTarget)
            ) {
                return;
            }

            $(this).removeClass('dh-drop-target-active');
        }
    );

    // Move the dragged file using the existing move form and endpoint.
    $(document).on(
        'drop.dhFileMove',
        '[data-folder-card], [data-folder-row]',
        function (e) {
            if (!isAdmin || !dhDraggedAttachment) {
                return;
            }

            e.preventDefault();
            e.stopPropagation();

            // Declare the dragged file before using it.
            const draggedFile = dhDraggedAttachment;
            const $target = $(this);

            const targetFolderId = String(
                $target.attr('data-folder-id') || ''
            );

            const targetFolderName = String(
                $target.attr('data-folder-title') ||
                $target.attr('data-folder-name') ||
                'this folder'
            );

            const sourceFolderId = String(
                draggedFile.sourceFolderId || ''
            );

            $target.removeClass('dh-drop-target-active');

            if (!targetFolderId) {
                alert('Could not identify the destination folder.');
                return;
            }

            if (!sourceFolderId) {
                alert(
                    'Could not identify the source folder. ' +
                    'Refresh the page and try again.'
                );
                return;
            }

            // A drop into the same folder must not submit a move.
            if (sourceFolderId === targetFolderId) {
                return;
            }

            if (
                !$fileMoveForm.length ||
                !$fileMoveFolderId.length
            ) {
                alert('The file move form was not found. Refresh the page.');
                return;
            }

            dhOpenDragMoveConfirm({
                type: 'file',
                title: 'Move File?',
                description: 'Move "' + draggedFile.name + '" into "' +
                    targetFolderName + '"?',
                destination: targetFolderName
            }, function () {
                // Prepare the existing single-file move form.
                pendingBulkFileMove = false;
                pendingFileMoveUrl = draggedFile.moveUrl;
                selectedMoveFolderId = targetFolderId;

                $fileMoveForm.attr('action', pendingFileMoveUrl);
                $fileMoveFolderId.val(targetFolderId);

                // Ensure only this attachment is moved.
                $fileMoveForm.find('[data-bulk-attachment-id]').remove();
                $fileMoveForm.find('input[name="attachment_ids[]"]').remove();

                closeFileMenus();
                closeFileMoveModal({ preserveFormValue: true });

                $fileMoveForm[0].requestSubmit();
            });
        }
    );
});