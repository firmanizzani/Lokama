import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { api, ApiError, apiURL } from '../lib/api';
import { Notice } from './Notice';

type ImageKind = 'profile' | 'product';
const acceptedImages = 'image/jpeg,image/png,image/webp';
const maxImageSize = 2 * 1024 * 1024;
export const isDemoIllustration = (id?: string | null) => Boolean(id?.startsWith('d3a0f070'));

const maxMediaBatchSize = 60;
const mediaBatchDelayMs = 12;

type MediaBatchWaiter = {
  resolve: (url: string) => void;
  reject: (error: unknown) => void;
};

type MediaBatchQueue = {
  timer: ReturnType<typeof setTimeout> | null;
  items: Map<string, { kind: ImageKind; id: string; waiters: MediaBatchWaiter[] }>;
};

const mediaQueues = new Map<string, MediaBatchQueue>();

function flushMediaQueue(token: string) {
  const queue = mediaQueues.get(token);
  if (!queue) return;
  if (queue.timer !== null) {
    clearTimeout(queue.timer);
    queue.timer = null;
  }
  const entries = [...queue.items.entries()];
  queue.items.clear();
  mediaQueues.delete(token);
  if (!entries.length) return;

  for (let offset = 0; offset < entries.length; offset += maxMediaBatchSize) {
    const chunk = entries.slice(offset, offset + maxMediaBatchSize);
    void api<{ urls: Record<string, string> }>('/media/links', {
      method: 'POST',
      token,
      body: { items: chunk.map(([, entry]) => ({ kind: entry.kind, id: entry.id })) },
    })
      .then((response) => {
        const urls = response.data.urls ?? {};
        for (const [key, entry] of chunk) {
          const url = urls[key] ?? '';
          for (const waiter of entry.waiters) waiter.resolve(url);
        }
      })
      .catch((error) => {
        // Fallback to single-item endpoint only if batch endpoint is unavailable on an older backend.
        if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
          for (const [, entry] of chunk) {
            const path = '/media/' + entry.kind + '/' + encodeURIComponent(entry.id) + '/link';
            void api<{ url: string }>(path, { token })
              .then((res) => {
                for (const waiter of entry.waiters) waiter.resolve(res.data.url);
              })
              .catch((singleErr) => {
                for (const waiter of entry.waiters) waiter.reject(singleErr);
              });
          }
          return;
        }
        for (const [, entry] of chunk) {
          for (const waiter of entry.waiters) waiter.reject(error);
        }
      });
  }
}

function requestBatchedMediaLink(kind: ImageKind, id: string, token: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    let queue = mediaQueues.get(token);
    if (!queue) {
      queue = { timer: null, items: new Map() };
      mediaQueues.set(token, queue);
    }
    const key = kind + ':' + id;
    const existing = queue.items.get(key);
    if (existing) {
      existing.waiters.push({ resolve, reject });
    } else {
      queue.items.set(key, { kind, id, waiters: [{ resolve, reject }] });
    }
    if (queue.items.size >= maxMediaBatchSize) {
      flushMediaQueue(token);
    } else if (queue.timer === null) {
      queue.timer = setTimeout(() => flushMediaQueue(token), mediaBatchDelayMs);
    }
  });
}

export function CatalogImage({
  kind,
  imageID,
  token,
  className,
  alt = '',
  fallback,
  illustrationLabel = false,
}: {
  kind: ImageKind;
  imageID?: string | null;
  token?: string;
  className?: string;
  alt?: string;
  fallback?: ReactNode;
  illustrationLabel?: boolean;
}) {
  const path = '/media/' + kind + '/' + encodeURIComponent(imageID ?? '');
  const [failedURL, setFailedURL] = useState('');
  const link = useQuery({
    queryKey: ['media', kind, imageID],
    enabled: Boolean(token && imageID),
    queryFn: () => requestBatchedMediaLink(kind, imageID!, token!),
    staleTime: 10 * 60_000,
    gcTime: 20 * 60_000,
  });
  const src = !imageID ? '' : token ? (link.data ?? '') : apiURL(path);
  return (
    <span
      className={className}
      aria-hidden={alt ? undefined : true}
    >
      {src && failedURL !== src ? (
        <>
          <img
            src={src}
            alt={alt}
            loading={token ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedURL(src)}
          />
          {illustrationLabel && isDemoIllustration(imageID) && (
            <small className="illustration-label">Ilustrasi</small>
          )}
        </>
      ) : (
        fallback
      )}
    </span>
  );
}

export function ImageFileField({
  file,
  setFile,
  noun,
  disabled,
}: {
  file: File | null;
  setFile: (file: File | null) => void;
  noun: string;
  disabled?: boolean;
}) {
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="image-field">
      <label>
        {noun}
        <input
          type="file"
          accept={acceptedImages}
          disabled={disabled}
          onChange={(event) => {
            const selected = event.target.files?.[0] ?? null;
            const valid =
              !selected ||
              (acceptedImages.split(',').includes(selected.type) &&
                selected.size > 0 &&
                selected.size <= maxImageSize);
            if (!valid) event.target.value = '';
            setError(valid ? '' : 'Pilih foto JPG, PNG, atau WebP maksimal 2 MB.');
            setFile(valid ? selected : null);
          }}
        />
      </label>
      <p className="muted-note">JPG, PNG, atau WebP. Maksimal 2 MB.</p>
      {error && <Notice error>{error}</Notice>}
      {file && preview && (
        <img
          className="upload-preview"
          src={preview}
          alt={'Pratinjau ' + noun.toLowerCase()}
        />
      )}
    </div>
  );
}

export async function saveImage(path: string, token: string, file: File | null) {
  const response = await api<{ image_id: string | null }>(path, {
    method: file ? 'PUT' : 'DELETE',
    token,
    body: file ?? undefined,
  });
  return response.data.image_id;
}

export function ProfileImageEditor({
  token,
  imageID,
  onChange,
}: {
  token: string;
  imageID?: string | null;
  onChange: (imageID: string | null) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();
  const [pending, setPending] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  async function change(next: File | null) {
    setPending(true);
    setFeedback(undefined);
    try {
      const value = await saveImage('/businesses/me/image', token, next);
      setFile(null);
      setInputKey((key) => key + 1);
      onChange(value);
      setFeedback({ text: next ? 'Foto profil tersimpan.' : 'Foto profil dihapus.', error: false });
    } catch (error) {
      setFeedback({
        text: error instanceof Error ? error.message : 'Foto belum dapat disimpan.',
        error: true,
      });
    } finally {
      setPending(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (file && !pending) void change(file);
  }
  return (
    <form
      className="editor form-stack profile-image-editor"
      onSubmit={submit}
    >
      <h2>Foto profil usaha</h2>
      <p className="muted-note">Foto tampil di direktori saat profil dipublikasikan.</p>
      <CatalogImage
        kind="profile"
        imageID={imageID}
        token={token}
        className="profile-image-preview"
        alt="Foto profil usaha saat ini"
        fallback={
          <ImagePlus
            size={28}
            aria-hidden="true"
          />
        }
      />
      <ImageFileField
        key={inputKey}
        file={file}
        setFile={setFile}
        noun="Pilih foto profil"
        disabled={pending}
      />
      {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
      <div className="actions">
        <button
          className="button primary"
          disabled={pending || !file}
        >
          <Upload
            size={16}
            aria-hidden="true"
          />
          {pending ? 'Memproses…' : 'Simpan foto'}
        </button>
        {imageID && (
          <button
            className="button outline"
            type="button"
            disabled={pending}
            onClick={() => {
              if (window.confirm('Hapus foto profil usaha ini?')) void change(null);
            }}
          >
            <Trash2
              size={16}
              aria-hidden="true"
            />{' '}
            Hapus foto
          </button>
        )}
      </div>
    </form>
  );
}
