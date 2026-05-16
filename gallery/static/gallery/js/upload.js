function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

const uploadForm = document.getElementById('upload-form');
if (uploadForm) {
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('id_images');
    const browseBtn = document.getElementById('browse-btn');
    const preview = document.getElementById('preview');
    const progressWrapper = document.getElementById('upload-progress');
    const progressBar = document.getElementById('upload-progress-bar');
    const uploadStatus = document.getElementById('upload-status');
    const csrfToken = getCookie('csrftoken');

    function getSelectedFiles() {
        return Array.from(fileInput.files || []);
    }

    browseBtn.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('click', event => { if (event.target === dropzone) fileInput.click(); });

    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, event => {
            event.preventDefault();
            event.stopPropagation();
            dropzone.classList.add('drag-over');
        });
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, event => {
            event.preventDefault();
            event.stopPropagation();
            dropzone.classList.remove('drag-over');
        });
    });

    dropzone.addEventListener('drop', event => {
        const droppedFiles = Array.from(event.dataTransfer.files || []);
        if (droppedFiles.length) {
            try {
                const dataTransfer = new DataTransfer();
                droppedFiles.forEach(file => dataTransfer.items.add(file));
                fileInput.files = dataTransfer.files;
            } catch (error) {
                // Some browsers disallow setting fileInput.files; fallback to preview only
            }
        }
        renderPreview();
    });

    fileInput.addEventListener('change', renderPreview);

    function renderPreview() {
        preview.innerHTML = '';
        const files = getSelectedFiles();
        if (!files.length) {
            preview.innerHTML = '<div class="upload-empty">Aucun fichier sélectionné pour le moment.</div>';
            return;
        }
        files.slice(0, 50).forEach(file => {
            const url = URL.createObjectURL(file);
            preview.insertAdjacentHTML('beforeend', `
                <div class="upload-preview-card">
                    <img src="${url}" alt="${file.name}" />
                    <div class="preview-meta">${file.name}</div>
                </div>
            `);
        });
        if (files.length > 50) {
            preview.insertAdjacentHTML('beforeend', `
                <div class="upload-more">+ ${files.length - 50} fichier(s) supplémentaire(s) sélectionné(s)</div>
            `);
        }
    }

    uploadForm.addEventListener('submit', event => {
        event.preventDefault();
        const files = getSelectedFiles();
        if (!files.length) {
            uploadStatus.innerText = 'Veuillez sélectionner au moins une image avant de télécharger.';
            return;
        }

        const validFiles = files.filter(file => file.type.startsWith('image/'));
        if (!validFiles.length) {
            uploadStatus.innerText = 'Veuillez sélectionner des images valides (JPEG, PNG, WEBP, etc.).';
            return;
        }

        // Configuration: max resize width and jpeg quality for client-side compression
        const MAX_WIDTH = 2560;
        const QUALITY = 0.8; // 80%
        const BATCH_SIZE = 30; // number of images per request

        // compress one file to a Blob (JPEG), iteratively reduce quality/size to fit Cloudinary limits
        const MAX_CLOUDINARY_SIZE = 10 * 1024 * 1024; // 10 MB (common default)
        const compressImage = (file) => {
            return new Promise((resolve, reject) => {
                try {
                    const img = new Image();
                    img.onload = async () => {
                        try {
                            let targetWidth = img.width;
                            let targetHeight = img.height;
                            if (targetWidth > MAX_WIDTH) {
                                const ratio = MAX_WIDTH / targetWidth;
                                targetWidth = MAX_WIDTH;
                                targetHeight = Math.round(targetHeight * ratio);
                            }

                            const canvas = document.createElement('canvas');
                            const ctx = canvas.getContext('2d');

                            let quality = QUALITY;
                            let lastBlob = null;

                            while (true) {
                                canvas.width = targetWidth;
                                canvas.height = targetHeight;
                                ctx.clearRect(0, 0, canvas.width, canvas.height);
                                ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

                                // get blob
                                // wrap toBlob in promise
                                const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
                                if (!blob) throw new Error('Compression failed');

                                lastBlob = blob;
                                if (blob.size <= MAX_CLOUDINARY_SIZE || (quality <= 0.35 && targetWidth <= 800)) {
                                    // good enough or minimum reached
                                    const newFile = new File([blob], (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
                                    resolve(newFile);
                                    return;
                                }

                                // reduce quality first
                                if (quality > 0.4) {
                                    quality = Math.max(0.35, quality - 0.15);
                                    continue;
                                }

                                // if quality already low, reduce dimensions
                                targetWidth = Math.round(targetWidth * 0.8);
                                targetHeight = Math.round(targetHeight * 0.8);
                                quality = Math.max(0.3, quality - 0.05);
                                if (targetWidth < 200 || targetHeight < 200) {
                                    // give up and return last blob
                                    const newFile = new File([lastBlob], (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
                                    resolve(newFile);
                                    return;
                                }
                            }
                        } catch (err) {
                            reject(err);
                        }
                    };
                    img.onerror = (e) => reject(e);
                    img.src = URL.createObjectURL(file);
                } catch (err) {
                    reject(err);
                }
            });
        };

        // send a batch via XHR to get upload progress
        const sendBatch = (filesBatch) => {
            return new Promise((resolve, reject) => {
                const formData = new FormData();
                filesBatch.forEach(f => formData.append('images', f));
                formData.append('csrfmiddlewaretoken', csrfToken);

                const xhr = new XMLHttpRequest();
                xhr.open('POST', uploadForm.action, true);
                xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');

                xhr.upload.addEventListener('progress', (e) => {
                    if (!e.lengthComputable) return;
                    const percent = Math.round((e.loaded / e.total) * 100);
                    progressWrapper.classList.remove('d-none');
                    progressBar.style.width = `${percent}%`;
                    progressBar.innerText = `${percent}%`;
                    uploadStatus.innerText = `Téléversement ${percent}%...`;
                });

                xhr.onload = () => {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            const data = JSON.parse(xhr.responseText);
                            resolve(data);
                        } catch (e) {
                            resolve({ ok: true });
                        }
                    } else {
                        try {
                            const data = JSON.parse(xhr.responseText);
                            reject(data.error || data);
                        } catch (e) {
                            reject(new Error('Upload failed'));
                        }
                    }
                };

                xhr.onerror = () => reject(new Error('Network error'));
                xhr.send(formData);
            });
        };

        (async () => {
            try {
                // compress sequentially to avoid memory spikes
                const compressed = [];
                for (let i = 0; i < validFiles.length; i++) {
                    const f = validFiles[i];
                    uploadStatus.innerText = `Préparation ${i + 1}/${validFiles.length}...`;
                    const cf = await compressImage(f);
                    compressed.push(cf);
                }

                // batch upload sequentially
                for (let i = 0; i < compressed.length; i += BATCH_SIZE) {
                    const batch = compressed.slice(i, i + BATCH_SIZE);
                    uploadStatus.innerText = `Envoi batch ${Math.floor(i / BATCH_SIZE) + 1}...`;
                    const res = await sendBatch(batch);
                    if (!res || res.ok === false) throw new Error(res && res.error ? res.error : 'Batch upload failed');
                }

                // finished
                uploadStatus.innerText = 'Téléversement terminé.';
                window.location = uploadForm.action; // fallback; server may redirect
            } catch (err) {
                uploadStatus.innerText = `Échec du téléversement : ${err && err.message ? err.message : err}`;
            }
        })();
    });
}
