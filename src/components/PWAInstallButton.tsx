import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-pink-600 text-white text-xs font-semibold hover:bg-pink-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-xs"
      >
        <img
          src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
          alt=""
          className="w-4 h-4 rounded-sm"
        />
        <Download className="w-3.5 h-3.5" />
        <span>ដំឡើងកម្មវិធីលើឧបករណ៍</span>
      </button>
    );
  }

  // iOS Safari or browsers without beforeinstallprompt: offer clean shortcut guide
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-pink-200 bg-pink-50/70 text-pink-800 text-xs font-semibold hover:bg-pink-100/70 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
      >
        <img
          src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
          alt=""
          className="w-4 h-4 rounded-sm"
        />
        <span>{isIOS ? 'បង្កើត Shortcut លើ iPhone/iPad' : 'បន្ថែម Shortcut លើអេក្រង់'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border border-stone-200 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
                  alt="ឡូហ្គោ អានសប្បាយ"
                  className="w-11 h-11 rounded-xl border border-stone-100 shadow-xs"
                />
                <div>
                  <h3 id="pwa-guide-title" className="text-base font-bold text-stone-900">
                    ដំឡើងកម្មវិធី «អានសប្បាយ»
                  </h3>
                  <p className="text-xs text-stone-500">បង្ហាញឡូហ្គោលើអេក្រង់ដើម</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                aria-label="បិទ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs sm:text-sm text-stone-700 bg-stone-50 rounded-2xl p-4">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-pink-600">១.</span>
                  <span>
                    ចុចប៊ូតុង <Share className="w-4 h-4 inline text-blue-600 mx-0.5" /> <strong>Share</strong> នៅខាងក្រោម ឬខាងលើ Safari។
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-pink-600">២.</span>
                  <span>
                    អូសចុះក្រោម រួចចុច <strong>Add to Home Screen</strong>។
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-pink-600">៣.</span>
                  <span>
                    ចុច <strong>Add</strong> នោះឡូហ្គោ «អានសប្បាយ» នឹងបង្ហាញលើអេក្រង់ដើម។
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-2 text-xs sm:text-sm text-stone-700 bg-stone-50 rounded-2xl p-4">
                <p className="flex items-center gap-2 font-semibold text-stone-900">
                  <Smartphone className="w-4 h-4 text-pink-600 shrink-0" />
                  <span>របៀបបន្ថែមលើ Chrome / Edge៖</span>
                </p>
                <p>
                  ចុចម៉ឺនុយ <strong>⋮</strong> (ឬរូប Install ក្នុង Address Bar) រួចជ្រើស <strong>Install app</strong> ឬ <strong>Add to Home screen</strong> ដើម្បីបង្ហាញឡូហ្គោលើអេក្រង់។
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800 transition-colors"
            >
              យល់ព្រម
            </button>
          </div>
        </div>
      )}
    </>
  );
};
