import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

export function SearchBox({ initial = "", autoFocus = false }: { initial?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial);
  const navigate = useNavigate();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    if (text) navigate(`/search?q=${encodeURIComponent(text)}`);
  };

  return (
    <form className="search" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor="q">
        Search a medicine
      </label>
      <input
        id="q"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Type a generic name, e.g. paracetamol 500"
        autoComplete="off"
        autoFocus={autoFocus}
        enterKeyHint="search"
      />
      <button className="btn" type="submit">
        <Search size={18} aria-hidden="true" /> Search
      </button>
    </form>
  );
}
