import React, {useEffect, useState} from 'react';
import {Check, Copy, Download, Share2, X} from 'lucide-react';
import {PlayerProfile} from '../types/game';
import {
  buildShareText,
  generateScoreCardBlob,
  getSocialShareUrls,
  ShareScoreData,
} from '../utils/shareScore';

interface ShareModalProps {
  profile: PlayerProfile;
  data: ShareScoreData;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({profile, data, onClose}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);

  const shareText = buildShareText(profile, data);
  const urls = getSocialShareUrls(shareText);

  useEffect(() => {
    let active = true;
    generateScoreCardBlob(profile, data).then((b) => {
      if (!active || !b) return;
      setBlob(b);
      setPreviewUrl(URL.createObjectURL(b));
    });
    return () => {
      active = false;
    };
  }, [profile, data]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      const shareData: ShareData = {
        title: 'Skor ParkirPro',
        text: shareText,
        url: window.location.origin,
      };
      if (blob && navigator.canShare) {
        const file = new File([blob], `parkirpro-level-${data.levelId}.png`, {type: 'image/png'});
        if (navigator.canShare({files: [file]})) {
          shareData.files = [file];
        }
      }
      await navigator.share(shareData);
    } catch {
      // user cancelled
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${window.location.origin}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `parkirpro-skor-level-${data.levelId}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#161D24] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h3 className="text-lg font-bold text-white">Bagikan Pencapaian</h3>
            <p className="text-xs text-slate-400">
              Pamerkan kartu skor Anda ke media sosial secara instan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#0F1419]">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Kartu Skor ParkirPro"
              className="aspect-[1200/630] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[1200/630] items-center justify-center text-xs text-slate-400">
              Menyiapkan kartu skor...
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <a
            href={urls.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 whitespace-nowrap"
          >
            WhatsApp
          </a>
          <a
            href={urls.twitter}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 whitespace-nowrap"
          >
            Bagikan di X
          </a>
          <a
            href={urls.facebook}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 whitespace-nowrap"
          >
            Facebook
          </a>
        </div>

        <div className="mt-3 flex flex-wrap gap-3">
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 whitespace-nowrap"
            >
              <Share2 className="h-4 w-4" />
              Bagikan Langsung
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            disabled={!previewUrl}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Unduh Gambar
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10 whitespace-nowrap"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Tersalin' : 'Salin Teks'}
          </button>
        </div>
      </div>
    </div>
  );
};
