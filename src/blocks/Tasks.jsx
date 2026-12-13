import { useRef, useState } from "react";

const Tasks = () => {
  const [items, setItems] = useState([
    { id: 1, text: "Give this app a name", done: false },
    { id: 2, text: "Send it to someone", done: false },
  ]);
  const [draft, setDraft] = useState("");
  const nextId = useRef(3);

  const add = (event) => {
    event.preventDefault();
    if (!draft.trim()) return;
    setItems([...items, { id: nextId.current++, text: draft.trim(), done: false }]);
    setDraft("");
  };

  return (
    <>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-3 py-1.5">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => setItems(items.map((i) => (i === item ? { ...i, done: !i.done } : i)))}
                className="size-5 shrink-0 accent-[var(--accent)]"
              />
              <span className={`break-words ${item.done ? "line-through opacity-60" : ""}`}>{item.text}</span>
            </label>
            <button
              type="button"
              aria-label={`Delete ${item.text}`}
              onClick={() => setItems(items.filter((i) => i !== item))}
              className="grid size-8 place-items-center rounded-lg text-2xl leading-none hover:bg-ink/10"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={60}
          aria-label="New task"
          placeholder="Add a task"
          className="app-field min-w-0 flex-1"
        />
        <button type="submit" className="app-button">
          Add
        </button>
      </form>
    </>
  );
};

export default Tasks;
