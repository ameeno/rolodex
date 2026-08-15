import { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';

interface PhotoInputProps {
  value: string | null; // data URL
  onChange: (dataUrl: string | null) => void;
  name: string;
}

/** Downscale an image data URL to at most maxEdge pixels (keeps aspect). */
export function downscaleImage(dataUrl: string, maxEdge = 512, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        if (scale >= 1) {
          resolve(dataUrl);
          return;
        }
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Could not read image'));
    img.src = dataUrl;
  });
}

/** Photo uploader with preview. Reads the file client-side, downscales it, and
 * emits a data URL (stored in SQLite as a BLOB by the API). */
export default function PhotoInput({ value, onChange, name }: PhotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('Image is too large (max 15 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setBusy(true);
        const small = await downscaleImage(String(reader.result));
        onChange(small);
      } catch {
        setError('Could not process that image.');
      } finally {
        setBusy(false);
      }
    };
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
          <span>{busy ? 'Processing…' : 'Add photo'}</span>
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
