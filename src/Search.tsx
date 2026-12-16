import { useEffect, useId, useState } from "react";
import { cities } from "./data";
import { call } from "./circuit";
export type Match = { name: string; xy: number[] };
export default function Search({
  value,
  placeholder,
  update,
}: {
  value: string;
  placeholder: string;
  update: (name: string, v?: Match) => void;
}) {
  const [list, set] = useState<Match[]>([]),
    [active, focus] = useState(false),
    id = useId();
  useEffect(() => {
    if (
      !active ||
      value.trim().length < 3 ||
      list.some((v) => v.name === value)
    )
      return;
    const c = new AbortController();
    const timer = setTimeout(
      () =>
        call("photon", { name: value.trim() }, c.signal)
          .then((rows) => {
            if (!c.signal.aborted) set(rows);
          })
          .catch(() => set([])),
      550,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [value, active]);
  return (
    <>
      <input
        list={id}
        required
        maxLength={100}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        onChange={(e) => {
          const name = e.target.value;
          update(
            name,
            list.find((v) => v.name === name),
          );
        }}
      />
      <datalist id={id}>
        {[...new Set([...list.map((v) => v.name), ...Object.keys(cities)])].map(
          (n) => (
            <option value={n} key={n} />
          ),
        )}
      </datalist>
    </>
  );
}
