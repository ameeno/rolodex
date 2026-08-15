import { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';

interface PhotoInputProps {
  value: string | null; // data URL
  onChange: (dataUrl: string | null) => void;
  name: string;
}

/** Photo uploader with preview. Reads the file client-side and emits a data URL. */
export default function PhotoInput({ value, onChange, name }: PhotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Image is too large (max 8 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div className="photo-input">
      {value ? (
        <div className="photo-input-preview">
          <img src={value} alt="Preview" />
          <div className="photo-input-actions">
            <button type="button" className="icon-button" onClick={() => inputRef.current?.click()} title="Change photo">
              <Camera size={16} />
            </button>
            <button type="button" className="icon-button" onClick={() => onChange(null)} title="Remove photo">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="photo-input-placeholder" onClick={() => inputRef.current?.click()}>
          <Camera size={20} />
          <span>Add photo</span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
