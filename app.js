const STORAGE_KEY = "first-ai-app-notes";

const editor = document.querySelector("#editor");
const editorHeading = document.querySelector("#editor-heading");
const noteForm = document.querySelector("#note-form");
const titleInput = document.querySelector("#note-title");
const contentInput = document.querySelector("#note-content");
const formError = document.querySelector("#form-error");
const noteList = document.querySelector("#note-list");
const emptyState = document.querySelector("#empty-state");
const notesCount = document.querySelector("#notes-count");
const storageStatus = document.querySelector("#storage-status");

let notes = [];
let editingId = null;
let storageAvailable = true;

function showStorageStatus(message) {
  storageStatus.textContent = message;
  storageStatus.hidden = false;
}

function readNotes() {
  try {
    const savedNotes = localStorage.getItem(STORAGE_KEY);
    if (savedNotes === null) return [];

    const parsedNotes = JSON.parse(savedNotes);
    if (
      !Array.isArray(parsedNotes) ||
      parsedNotes.some(
        (note) =>
          note === null ||
          typeof note !== "object" ||
          typeof note.id !== "string" ||
          typeof note.title !== "string" ||
          typeof note.content !== "string" ||
          !Number.isFinite(note.updatedAt) ||
          !Number.isFinite(new Date(note.updatedAt).getTime()),
      )
    ) {
      throw new Error("Saved notes have an invalid format.");
    }

    return parsedNotes;
  } catch (error) {
    storageAvailable = false;
    console.error("Could not load saved notes:", error);
    showStorageStatus(
      "保存済みのメモを読み込めませんでした。この画面で作成するメモは保存されません。",
    );
    return [];
  }
}

function persistNotes() {
  if (!storageAvailable) return false;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch (error) {
    storageAvailable = false;
    console.error("Could not save notes:", error);
    showStorageStatus(
      "メモを端末に保存できませんでした。ブラウザーの保存領域を確認してください。",
    );
    return false;
  }
}

function formatUpdatedAt(timestamp) {
  return new Intl.DateTimeFormat("ja-JP", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

function createNoteElement(note) {
  const article = document.createElement("article");
  article.className = "note-card";

  const content = document.createElement("div");
  content.className = "note-card__content";

  const title = document.createElement("h3");
  title.className = "note-card__title";
  title.textContent = note.title || "無題のメモ";

  const preview = document.createElement("p");
  preview.className = "note-card__preview";
  preview.textContent = note.content;

  const footer = document.createElement("div");
  footer.className = "note-card__footer";

  const updated = document.createElement("time");
  updated.className = "note-card__date";
  updated.dateTime = new Date(note.updatedAt).toISOString();
  updated.textContent = formatUpdatedAt(note.updatedAt);

  const actions = document.createElement("div");
  actions.className = "note-card__actions";

  const editButton = document.createElement("button");
  editButton.className = "text-button";
  editButton.type = "button";
  editButton.textContent = "編集";
  editButton.setAttribute("aria-label", `「${title.textContent}」を編集`);
  editButton.addEventListener("click", () => openEditor(note));

  const deleteButton = document.createElement("button");
  deleteButton.className = "text-button text-button--delete";
  deleteButton.type = "button";
  deleteButton.textContent = "削除";
  deleteButton.setAttribute("aria-label", `「${title.textContent}」を削除`);
  deleteButton.addEventListener("click", () => deleteNote(note));

  content.append(title, preview);
  actions.append(editButton, deleteButton);
  footer.append(updated, actions);
  article.append(content, footer);
  return article;
}

function renderNotes() {
  const sortedNotes = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
  noteList.replaceChildren(...sortedNotes.map(createNoteElement));
  notesCount.textContent = `${notes.length}件`;
  emptyState.hidden = notes.length !== 0;
}

function openEditor(note = null) {
  editingId = note?.id ?? null;
  editorHeading.textContent = editingId ? "メモを編集" : "新しいメモ";
  titleInput.value = note?.title ?? "";
  contentInput.value = note?.content ?? "";
  formError.hidden = true;
  formError.textContent = "";
  editor.hidden = false;
  titleInput.focus();
}

function closeEditor() {
  editor.hidden = true;
  noteForm.reset();
  editingId = null;
  formError.hidden = true;
  formError.textContent = "";
}

function deleteNote(note) {
  const label = note.title || "無題のメモ";
  if (!window.confirm(`「${label}」を削除しますか？`)) return;

  notes = notes.filter((item) => item.id !== note.id);
  persistNotes();
  renderNotes();
}

document.querySelector("#new-note").addEventListener("click", () => openEditor());
document.querySelector("#first-note").addEventListener("click", () => openEditor());
document.querySelector("#close-editor").addEventListener("click", closeEditor);
document.querySelector("#cancel-edit").addEventListener("click", closeEditor);

noteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  const content = contentInput.value.trim();

  if (!title && !content) {
    formError.textContent = "タイトルか内容を入力してください。";
    formError.hidden = false;
    return;
  }

  const updatedAt = Date.now();
  if (editingId) {
    notes = notes.map((note) =>
      note.id === editingId ? { ...note, title, content, updatedAt } : note,
    );
  } else {
    notes.push({
      id: globalThis.crypto?.randomUUID?.() ?? `${updatedAt}-${Math.random()}`,
      title,
      content,
      updatedAt,
    });
  }

  persistNotes();
  renderNotes();
  closeEditor();
});

notes = readNotes();
renderNotes();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch((error) => {
      console.error("Service worker registration failed:", error);
      showStorageStatus("オフライン利用の設定を有効にできませんでした。");
    });
  });
}
