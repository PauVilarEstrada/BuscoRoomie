import { tx } from "../../lib/tx";
import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";

interface Props {
  label: string;
  min: number;
  max: number;
  files: File[];
  onChange: (files: File[]) => void;
}

export default function ImageUploader({ label, min, max, files, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)].slice(0, max);
    onChange(next);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className={`text-xs ${files.length < min ? "text-brand-500 dark:text-brand-300" : "text-subtle"}`}>
          {files.length}/{max} (mín. {min})
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {files.map((f, i) => (
          <div key={i} className="relative aspect-square overflow-hidden rounded-xl">
            <img src={URL.createObjectURL(f)} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white"
              aria-label={tx("Quitar foto")}
            >
              <X size={14} />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-line text-subtle transition hover:border-brand-400 hover:text-brand-500"
          >
            <ImagePlus size={24} />
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
