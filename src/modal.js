/** @type {Set<string>} */
const openModals = new Set();

let modalsInitialized = false;

function syncBodyScrollLock() {
  document.body.classList.toggle("modal-open", openModals.size > 0);
}

/**
 * @param {string} modalId
 */
export function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) {
    return;
  }

  modal.hidden = false;
  openModals.add(modalId);
  syncBodyScrollLock();

  const dialog = modal.querySelector(".modal__dialog");
  const focusTarget = dialog?.querySelector("input, textarea, button");
  if (focusTarget instanceof HTMLElement) {
    focusTarget.focus();
  }
}

/**
 * @param {string} modalId
 */
export function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) {
    return;
  }

  modal.hidden = true;
  openModals.delete(modalId);
  syncBodyScrollLock();
}

export function initModals() {
  if (modalsInitialized) {
    return;
  }
  modalsInitialized = true;

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const closeTrigger = target.closest("[data-modal-close]");
    if (!closeTrigger) {
      return;
    }

    const modalId = closeTrigger.getAttribute("data-modal-close");
    if (modalId) {
      closeModal(modalId);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || openModals.size === 0) {
      return;
    }

    const lastModalId = [...openModals].at(-1);
    if (lastModalId) {
      closeModal(lastModalId);
    }
  });
}
