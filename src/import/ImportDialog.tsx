import { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileUp, Upload } from 'lucide-react';
import { useImport, useImportPreview } from '../api';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { IMPORT_FIELDS, type ImportField, type Mapping } from '../../shared/import';
import type { ImportPreview as Preview } from '../../shared/types';

type Step = 'upload' | 'mapping' | 'done';

const CSV_TEMPLATE = [
  'Full Name,Email Address,Phone Number,Company,Job Title,City,Birthday,Tags',
  'e.g. Jane Doe,jane@example.com,+1 555 0100,Acme Corp,Designer,London,1990-05-15,friends; work',
].join('\n');

function downloadTemplate() {
  const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'touchbase-contacts-template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export default function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [step, setStep] = useState<Step>('upload');
  const [fileName, setFileName] = useState('');
  const [content, setContent] = useState('');
  const [mapping, setMapping] = useState<Mapping>({});
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const previewMutation = useImportPreview();
  const importMutation = useImport();

  useEffect(() => {
    if (open) {
      setStep('upload');
      setFileName('');
      setContent('');
      setMapping({});
      setError(null);
      setResult(null);
    }
  }, [open]);

  const readFile = (file: File) => {
    setError(null);
    if (!/.(csv|vcf|vcard)$/i.test(file.name)) {
      setError('Please choose a .csv or .vcf (vCard) file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      setFileName(file.name);
      setContent(text);
      previewMutation.mutate(
        { fileName: file.name, content: text },
        {
          onSuccess: (preview: Preview) => {
            if (preview.format === 'csv') {
              const guess: Mapping = {};
              // Start with an empty mapping; auto-guess from the response columns.
              setMapping({});
              setStep('mapping');
              guessMapping(preview);
            } else {
              setStep('mapping');
            }
          },
          onError: (e) => setError((e as Error).message),
        },
      );
    };
    reader.readAsText(file);
  };

  const guessMapping = (preview: Preview) => {
    // The server already auto-guessed; surface it by mapping fields to columns
    // based on the preview's drafts (we re-derive: simplest is to let the user
    // pick; start with the server's guess which we can ask for by calling
    // preview with a fresh mapping). We approximate by leaving fields empty and
    // letting the user assign them.
    void preview;
  };

  const rePreview = (m: Mapping) => {
    previewMutation.mutate({ fileName, content, mapping: m });
  };

  const onMappingChange = (field: ImportField, value: string) => {
    const next: Mapping = { ...mapping };
    if (value === '') delete next[field];
    else next[field] = Number(value);
    setMapping(next);
    rePreview(next);
  };

  const currentPreview = previewMutation.data;

  const doImport = () => {
    importMutation.mutate(
      { fileName, content, mapping, skipDuplicates },
      {
        onSuccess: (res) => {
          setResult({ created: res.created.length, skipped: res.skipped });
          setStep('done');
          toast(
            res.created.length + ' imported' + (res.skipped > 0 ? ', ' + res.skipped + ' duplicate' + (res.skipped === 1 ? '' : 's') + ' skipped' : ''),
          );
        },
        onError: (e) => setError((e as Error).message),
      },
    );
  };

  return (
    <Modal open={open} onClose={onClose} title="Import people" wide>
      {step === 'upload' && (
        <div className="import-step">
          <div
            className="drop-zone"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) readFile(f);
            }}
          >
            <FileUp size={32} />
            <p>
              <strong>Choose a CSV or vCard file</strong>
            </p>
            <p className="muted small">Drag &amp; drop here, or click to browse. Duplicate people are flagged, never silently created.</p>
          </div>
          <button type="button" className="text-link small" onClick={downloadTemplate} style={{ marginTop: 10 }}>
            <Download size={13} /> Download a CSV template (headers only)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.vcf,.vcard"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readFile(f);
            }}
          />
          {previewMutation.isPending && <p className="muted small">Reading file…</p>}
          {error && <p className="field-error">{error}</p>}
        </div>
      )}

      {step === 'mapping' && currentPreview && (
        <div className="import-step">
          <div className="import-summary">
            <FileSpreadsheet size={18} />
            <span>
              <strong>{fileName}</strong> — {currentPreview.rawRows} rows ·{' '}
              <span className="text-new">{currentPreview.newCount} new</span> ·{' '}
              <span className="text-dup">{currentPreview.duplicateCount} likely duplicate{currentPreview.duplicateCount === 1 ? '' : 's'}</span>
            </span>
          </div>

          {currentPreview.format === 'csv' && (
            <div className="mapping-grid">
              {IMPORT_FIELDS.map((f) => (
                <label key={f.key} className="field">
                  <span>{f.label}</span>
                  <select value={mapping[f.key] ?? ''} onChange={(e) => onMappingChange(f.key, e.target.value)}>
                    <option value="">— ignore —</option>
                    {currentPreview.columns.map((c) => (
                      <option key={c.index} value={c.index}>
                        {c.header || 'Column ' + (c.index + 1)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}

          <div className="import-table-wrap">
            <table className="import-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Company</th>
                  <th>Birthday</th>
                </tr>
              </thead>
              <tbody>
                {currentPreview.drafts.slice(0, 50).map((d) => (
                  <tr key={d.rowIndex} className={d.status === 'duplicate' ? 'row-dup' : ''}>
                    <td>
                      <span className={'import-status import-' + d.status}>
                        {d.status === 'duplicate' ? 'Duplicate' : 'New'}
                      </span>
                      {d.status === 'duplicate' && d.matchedPersonName && (
                        <div className="muted small">matches {d.matchedPersonName}</div>
                      )}
                    </td>
                    <td>{d.name || <span className="muted">—</span>}</td>
                    <td className="muted">{d.email ?? '—'}</td>
                    <td className="muted">{d.phone ?? '—'}</td>
                    <td className="muted">{d.company ?? '—'}</td>
                    <td className="muted">{d.birthday ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {currentPreview.drafts.length > 50 && (
              <p className="muted small">…and {currentPreview.drafts.length - 50} more rows.</p>
            )}
          </div>

          <label className="check-field">
            <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
            <span>Skip likely duplicates ({currentPreview.duplicateCount}) — don't create second copies</span>
          </label>

          {importMutation.isPending && <p className="muted small">Importing…</p>}
          {error && <p className="field-error">{error}</p>}
          <div className="modal-actions">
            <button className="btn" onClick={() => setStep('upload')} disabled={importMutation.isPending}>
              Back
            </button>
            <button className="btn btn-primary" onClick={doImport} disabled={importMutation.isPending || currentPreview.newCount === 0}>
              <Upload size={16} /> Import {currentPreview.newCount} new {currentPreview.newCount === 1 ? 'person' : 'people'}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && result && (
        <div className="import-step">
          <div className="import-done">
            <FileSpreadsheet size={36} />
            <h3>Import complete</h3>
            <p className="muted">
              Added <strong>{result.created}</strong> {result.created === 1 ? 'person' : 'people'}
              {result.skipped > 0 && (
                <>
                  {' '}
                  and skipped <strong>{result.skipped}</strong> duplicate{result.skipped === 1 ? '' : 's'}
                </>
              )}
              .
            </p>
          </div>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
