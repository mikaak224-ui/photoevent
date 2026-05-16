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

let galleryApp = document.getElementById('gallery-app');
const selectedCount = document.getElementById('selected-count');
const confirmBtn = document.getElementById('confirm-selection-btn');
const lightbox = document.getElementById('lightbox');
const lightboxImage = document.getElementById('lightbox-image');
const closeLightbox = document.getElementById('close-lightbox');
const galleryContent = document.getElementById('gallery-content');
let eventSlug = galleryApp ? galleryApp.dataset.eventSlug : '';
let eventToken = galleryApp ? galleryApp.dataset.eventToken : '';
let apiBase = eventToken ? `/access/${eventToken}` : `/event/${eventSlug}`;
let selectedTotal = 0;
let selectedPhotos = new Set();
if (selectedCount) {
    const rawTotal = selectedCount.dataset.totalSelected || selectedCount.innerText.replace(/\D/g, '');
    selectedTotal = parseInt(rawTotal, 10) || 0;
}
let pageLoading = false;

function showToast(message, type = 'success') {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} position-fixed bottom-0 end-0 m-4 shadow-lg fade show`;
    alert.style.zIndex = '1050';
    alert.innerText = message;
    document.body.appendChild(alert);
    setTimeout(() => {
        alert.classList.remove('show');
        alert.classList.add('hide');
        alert.remove();
    }, 2500);
}

function updateSelectedCounter() {
    if (!selectedCount) return;
    selectedCount.innerText = `${selectedTotal} sélectionnée${selectedTotal === 1 ? '' : 's'}`;
    selectedCount.dataset.totalSelected = selectedTotal;
    const selCountEl = document.getElementById('selCount');
    if (selCountEl) selCountEl.textContent = selectedPhotos.size;
    if (confirmBtn) {
        confirmBtn.disabled = selectedTotal === 0;
    }
}

function setCardSelection(card, isSelected) {
    if (!card) return;
    const btn = card.querySelector('.select-btn');
    card.classList.toggle('selected', isSelected);
    if (btn) {
        btn.innerText = isSelected ? 'Sélectionné' : 'Sélectionner';
        btn.classList.toggle('active', isSelected);
    }
}

function initializeSelectionState() {
    selectedPhotos = new Set();
    document.querySelectorAll('.photo-card.selected').forEach(card => {
        const photoId = card.dataset.photoId;
        if (photoId) selectedPhotos.add(photoId);
        setCardSelection(card, true);
    });
    selectedTotal = selectedPhotos.size;
    updateSelectedCounter();
}

function attachCardListeners(container) {
    const photoCards = container.querySelectorAll('.photo-card');
    photoCards.forEach(card => {
        const image = card.querySelector('.gallery-image');
        const button = card.querySelector('.select-btn');
        const photoId = card.dataset.photoId;

        setCardSelection(card, card.classList.contains('selected'));

        if (image && lightbox && lightboxImage) {
            image.addEventListener('click', e => {
                e.stopPropagation();
                lightbox.style.display = 'flex';
                lightboxImage.src = image.dataset.full;
            });
        }

        if (button) {
            button.addEventListener('click', async e => {
                e.stopPropagation();
                if (!photoId) {
                    showToast('Impossible de sélectionner cette photo.', 'danger');
                    return;
                }
                try {
                    const response = await fetch(`${apiBase}/toggle/${photoId}/`, {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            'X-CSRFToken': getCookie('csrftoken'),
                            'X-Requested-With': 'XMLHttpRequest',
                        },
                    });
                    if (!response.ok) {
                        console.error('HTTP ERROR:', response.status);
                        showToast('Échec de la sélection', 'danger');
                        return;
                    }
                    const data = await response.json();
                    if (data.is_selected) {
                        selectedPhotos.add(photoId);
                        setCardSelection(card, true);
                        selectedTotal += 1;
                    } else {
                        selectedPhotos.delete(photoId);
                        setCardSelection(card, false);
                        selectedTotal = Math.max(0, selectedTotal - 1);
                    }
                    updateSelectedCounter();
                    showToast(data.is_selected ? 'Ajouté à la sélection' : 'Retiré de la sélection');
                } catch (error) {
                    console.error(error);
                    showToast('Échec de la sélection', 'danger');
                }
            });
        }
    });
}

function attachPaginationListeners() {
    const paginationButtons = document.querySelectorAll('.pagination-btn');
    paginationButtons.forEach(button => {
        button.addEventListener('click', event => {
            event.preventDefault();
            loadPage(button.href);
        });
    });
}

function initObserver() {
    const sentinel = document.getElementById('pagination-sentinel');
    if (!sentinel) return;

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const nextPageLink = document.querySelector('.pagination-btn.next');
                if (nextPageLink) {
                    loadPage(nextPageLink.href);
                }
            }
        });
    }, { rootMargin: '200px' });

    observer.observe(sentinel);
}

async function loadPage(url) {
    if (pageLoading || !galleryContent) return;
    pageLoading = true;

    try {
        const response = await fetch(url, {
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
        if (!response.ok) {
            showToast('Impossible de charger la page de la galerie', 'danger');
            return;
        }
        const html = await response.text();
        galleryApp = document.getElementById('gallery-app');
        if (galleryApp) {
            eventSlug = galleryApp.dataset.eventSlug;
            eventToken = galleryApp.dataset.eventToken;
            apiBase = eventToken ? `/access/${eventToken}` : `/event/${eventSlug}`;
            attachCardListeners(galleryApp);
            initializeSelectionState();
            attachPaginationListeners();
            initObserver();
        }
    } catch (error) {
        console.error(error);
        showToast('Impossible de charger la galerie', 'danger');
    } finally {
        pageLoading = false;
    }
}

if (galleryApp) {
    attachCardListeners(galleryApp);
    initializeSelectionState();
}
attachPaginationListeners();
initObserver();

const selectAllBtn = document.getElementById('selectAll');
const clearSelectionBtn = document.getElementById('clearSelection');

if (selectAllBtn) {
    selectAllBtn.addEventListener('click', () => {
        const cards = Array.from(document.querySelectorAll('.photo-card'));
        const newlySelected = cards.filter(card => !card.classList.contains('selected'));
        newlySelected.forEach(card => {
            const photoId = card.dataset.photoId;
            if (photoId) selectedPhotos.add(photoId);
            setCardSelection(card, true);
        });
        selectedTotal += newlySelected.length;
        updateSelectedCounter();
    });
}

if (clearSelectionBtn) {
    clearSelectionBtn.addEventListener('click', () => {
        const selectedCards = Array.from(document.querySelectorAll('.photo-card.selected'));
        const removedCount = selectedCards.length;
        selectedCards.forEach(card => {
            selectedPhotos.delete(card.dataset.photoId);
            setCardSelection(card, false);
        });
        selectedTotal = Math.max(0, selectedTotal - removedCount);
        updateSelectedCounter();
    });
}

if (confirmBtn) {
    confirmBtn.addEventListener('click', async () => {
        const selectedIds = [];
        document.querySelectorAll('.photo-card.selected').forEach(card => selectedIds.push(card.dataset.photoId));
        if (selectedIds.length === 0) {
            showToast('Sélectionnez au moins une photo avant de sauvegarder.', 'warning');
            return;
        }
        confirmBtn.disabled = true;
        confirmBtn.innerText = 'Enregistrement...';

        try {
            const response = await fetch(confirmBtn.dataset.url, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCookie('csrftoken'),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({ selected_ids: selectedIds }),
            });
            const data = await response.json();
            if (data.ok) {
                confirmBtn.innerText = 'Enregistré ✓';
                showToast('Sélection enregistrée avec succès');
            } else {
                confirmBtn.innerText = 'Erreur';
                showToast('Impossible d’enregistrer la sélection', 'danger');
            }
        } catch (error) {
            console.error(error);
            confirmBtn.innerText = 'Erreur';
            showToast('Impossible d’enregistrer la sélection', 'danger');
        }

        setTimeout(() => {
            confirmBtn.disabled = false;
            confirmBtn.innerText = 'Valider la sélection';
        }, 2000);
    });
}

if (closeLightbox) {
    closeLightbox.addEventListener('click', () => {
        if (lightbox) lightbox.style.display = 'none';
    });
}
if (lightbox) {
    lightbox.addEventListener('click', () => {
        lightbox.style.display = 'none';
    });
}
