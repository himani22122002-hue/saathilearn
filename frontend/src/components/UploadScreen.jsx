import { FileText, Image as ImageIcon, Sparkles, Upload, X } from 'lucide-react';
import { formatFileSize } from '../utils/textHelpers';

const LANGUAGE_OPTIONS = [
  {
    value: 'Hinglish',
    label: 'Hinglish',
    hint: 'Simple English + conversational Hindi',
  },
  {
    value: 'Hindi',
    label: 'Hindi',
    hint: 'सरल और आसान हिंदी में',
  },
  {
    value: 'English',
    label: 'English',
    hint: 'Clear, beginner-friendly English',
  },
];

export default function UploadScreen({
  theme,
  error,
  selectedFile,
  rawText,
  language,
  isDragging,
  canSubmit,
  fileInputRef,
  textAreaRef,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileSelect,
  onRemoveFile,
  onLoadSample,
  onRawTextChange,
  onLanguageChange,
  onSubmit,
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 text-center sm:text-left">
        <h1 className={`text-2xl font-bold tracking-tight sm:text-3xl ${theme.uploadHeading}`}>
          Turn tough chapters into easy chunks
        </h1>
        <p className={`mt-2 text-base ${theme.uploadSubtitle}`}>
          Upload a PDF or photo of your notes, paste text below, or try a quick sample chapter.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className={`space-y-6 rounded-2xl border p-6 transition-colors sm:p-8 ${theme.uploadForm}`}
      >
        {error && (
          <div
            role="alert"
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${theme.uploadError}`}
          >
            {error}
          </div>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="material-upload" className={`text-sm font-semibold ${theme.uploadLabel}`}>
              Upload PDF or Image
            </label>
            <span className={`text-xs ${theme.uploadHint}`}>PDF, PNG, JPG, WebP (max 20 MB)</span>
          </div>

          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={`relative rounded-xl border-2 border-dashed p-5 text-center transition ${
              isDragging ? theme.dropzoneActive : theme.dropzoneIdle
            }`}
          >
            <input
              ref={fileInputRef}
              id="material-upload"
              type="file"
              accept="application/pdf,image/*"
              onChange={(e) => onFileSelect(e.target.files?.[0])}
              className="sr-only"
            />

            {selectedFile ? (
              <div
                className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left ${theme.selectedFileCard}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {selectedFile.type === 'application/pdf' ? (
                    <FileText
                      className={`h-5 w-5 shrink-0 ${theme.selectedFileIcon}`}
                      aria-hidden="true"
                    />
                  ) : (
                    <ImageIcon
                      className={`h-5 w-5 shrink-0 ${theme.selectedFileIcon}`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-medium ${theme.selectedFileName}`}>
                      {selectedFile.name}
                    </p>
                    <p className={`text-xs ${theme.selectedFileSize}`}>
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRemoveFile}
                  aria-label="Remove selected file"
                  className={`cursor-pointer rounded-lg p-1.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.selectedFileRemove}`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="space-y-2 py-2">
                <div
                  className={`mx-auto flex h-10 w-10 items-center justify-center rounded-xl ${theme.dropzoneIconBg}`}
                >
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className={`text-sm ${theme.dropzoneText}`}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.dropzoneLink}`}
                  >
                    Choose a file
                  </button>{' '}
                  or drag and drop it here
                </p>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="raw-text-input" className={`text-sm font-semibold ${theme.uploadLabel}`}>
              Or Paste Your Study Notes
            </label>
            <button
              type="button"
              onClick={onLoadSample}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.sampleButton}`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Load Sample Chapter
            </button>
          </div>

          <textarea
            ref={textAreaRef}
            id="raw-text-input"
            rows={6}
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            placeholder="Paste a paragraph, textbook excerpt, or class notes here..."
            className={`w-full rounded-xl border px-4 py-3 text-sm leading-relaxed transition-colors focus:ring-2 focus:outline-none ${theme.textarea}`}
          />
        </div>

        <fieldset>
          <legend className={`mb-2.5 text-sm font-semibold ${theme.uploadLabel}`}>
            Preferred Language
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {LANGUAGE_OPTIONS.map((option) => {
              const checked = language === option.value;
              return (
                <label
                  key={option.value}
                  className={`flex cursor-pointer flex-col rounded-xl border p-3.5 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${theme.langOptionFocus} ${
                    checked ? theme.langOptionActive : theme.langOptionInactive
                  }`}
                >
                  <input
                    type="radio"
                    name="language"
                    value={option.value}
                    checked={checked}
                    onChange={() => onLanguageChange(option.value)}
                    className="sr-only"
                  />
                  <span className={`text-sm font-semibold ${theme.langOptionTitle}`}>
                    {option.label}
                  </span>
                  <span className={`mt-0.5 text-xs ${theme.langOptionHint}`}>{option.hint}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={!canSubmit}
          className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-base font-semibold shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${theme.submitButton}`}
        >
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          Simplify Into Micro-Chunks
        </button>
      </form>
    </div>
  );
}
