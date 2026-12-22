import React, { useState, useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import { Plus, ArrowUp, X, FileText, Loader2, Archive } from 'lucide-react';

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export interface AttachedFile {
  id: string;
  file: File;
  type: string;
  preview: string | null;
  uploadStatus: string;
  content?: string;
}

interface FilePreviewCardProps {
  file: AttachedFile;
  onRemove: (id: string) => void;
}

const FilePreviewCard: React.FC<FilePreviewCardProps> = ({ file, onRemove }) => {
  const isImage = file.type.startsWith('image/') && file.preview;
  return (
    <div className="relative group flex-shrink-0 w-24 h-24 rounded-xl overflow-hidden border border-bg-300 bg-bg-200 transition-all hover:border-text-400">
      {isImage ? (
        <div className="w-full h-full relative">
          <img src={file.preview!} alt={file.file.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors" />
        </div>
      ) : (
        <div className="w-full h-full p-3 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-bg-300 rounded">
              <FileText className="w-4 h-4 text-text-300" />
            </div>
            <span className="text-[10px] font-medium text-text-400 uppercase tracking-wider truncate">
              {file.file.name.split('.').pop()}
            </span>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-text-200 truncate" title={file.file.name}>{file.file.name}</p>
            <p className="text-[10px] text-text-500">{formatFileSize(file.file.size)}</p>
          </div>
        </div>
      )}
      <button onClick={() => onRemove(file.id)} className="absolute top-1 right-1 p-1 bg-black/50 hover:bg-black/70 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity">
        <X className="w-3 h-3" />
      </button>
      {file.uploadStatus === 'uploading' && (
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-white animate-spin" />
        </div>
      )}
    </div>
  );
};

export interface ChatInputSendData {
  message: string;
  files: AttachedFile[];
  model?: string;
}

interface SpotChatInputProps {
  onSendMessage: (data: ChatInputSendData) => void;
  disabled?: boolean;
  placeholder?: string;
  /** card = raised panel; minimal = flat composer bar (studio chat) */
  variant?: 'card' | 'minimal';
}

export interface SpotChatInputHandle {
  triggerFileUpload: () => void;
  focusInput: (prefill?: string) => void;
}

export const SpotChatInput = forwardRef<SpotChatInputHandle, SpotChatInputProps>(
  ({ onSendMessage, disabled, placeholder = 'Ask Spot anything...', variant = 'card' }, ref) => {
  const minimal = variant === 'minimal';
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    triggerFileUpload: () => fileInputRef.current?.click(),
    focusInput: (prefill?: string) => {
      if (prefill !== undefined) setMessage(prefill);
      setTimeout(() => {
        textareaRef.current?.focus();
        const len = textareaRef.current?.value.length ?? 0;
        textareaRef.current?.setSelectionRange(len, len);
      }, 0);
    },
  }));

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [message]);

  const handleFiles = useCallback((newFilesList: FileList | File[]) => {
    const newFiles = Array.from(newFilesList).map((file) => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      type: file.type || 'application/octet-stream',
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      uploadStatus: 'complete',
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    const pastedFiles: File[] = [];
    for (let i = 0; i < items.length; i += 1) {
      if (items[i].kind === 'file') {
        const file = items[i].getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      handleFiles(pastedFiles);
    }
  };

  const handleSend = () => {
    if (disabled || (!message.trim() && files.length === 0)) return;
    onSendMessage({ message: message.trim(), files });
    setMessage('');
    setFiles([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const hasContent = message.trim() || files.length > 0;

  return (
    <div
      className="relative w-full spot-fade-in"
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); if (e.dataTransfer.files) handleFiles(e.dataTransfer.files); }}
    >
      <div
        className={
          minimal
            ? `flex flex-col ${disabled ? 'opacity-60' : ''}`
            : `flex flex-col rounded-[28px] border border-[rgba(117,82,57,0.14)] bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(255,249,243,0.94))] shadow-[0_20px_54px_rgba(31,30,29,0.08)] transition-[box-shadow,border-color,transform] duration-250 focus-within:border-[rgba(217,119,87,0.28)] focus-within:shadow-[0_24px_60px_rgba(31,30,29,0.1)] ${disabled ? 'opacity-60' : ''}`
        }
      >
        {files.length > 0 && (
          <div className={`flex gap-3 overflow-x-auto pb-1 ${minimal ? 'pt-1' : 'px-4 pt-4'}`}>
            {files.map((file) => (
              <FilePreviewCard key={file.id} file={file} onRemove={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))} />
            ))}
          </div>
        )}
        <div className={minimal ? 'pb-1 pt-1' : 'px-5 pt-4 pb-2'}>
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full resize-none overflow-hidden border-0 bg-transparent text-[15px] leading-relaxed text-text-100 outline-none placeholder:text-text-400"
            rows={1}
          />
        </div>
        <div className={`flex items-center gap-2 ${minimal ? 'pb-2' : 'px-4 pb-4'}`}>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-text-400 transition-colors hover:border-[rgba(117,82,57,0.14)] hover:bg-white/60 hover:text-text-200"
            type="button"
          >
            <Plus className="w-5 h-5" />
          </button>
          <span className="text-xs font-medium uppercase tracking-[0.16em] text-text-400">Attach</span>
          <div className="flex-1" />
          <button
            onClick={handleSend}
            disabled={!hasContent || disabled}
            className={`flex h-10 min-w-[44px] items-center justify-center rounded-2xl px-3 transition-all duration-200 ${hasContent && !disabled ? 'bg-gradient-to-b from-accent to-accent-hover text-white shadow-[0_14px_28px_rgba(217,119,87,0.26)] hover:-translate-y-[1px]' : 'bg-accent/30 text-white/60 cursor-default'}`}
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </div>
      {isDragging && (
        <div className="absolute inset-0 bg-bg-200/90 border-2 border-dashed border-accent rounded-2xl z-50 flex flex-col items-center justify-center backdrop-blur-sm pointer-events-none">
          <Archive className="w-10 h-10 text-accent mb-2 animate-bounce" />
          <p className="text-accent font-medium">Drop files to attach</p>
        </div>
      )}
      <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }} />
    </div>
  );
});

SpotChatInput.displayName = 'SpotChatInput';

export default SpotChatInput;
