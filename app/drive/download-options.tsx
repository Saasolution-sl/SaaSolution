'use client';
import Link from 'next/link';
import { useState } from 'react';
import { FaApple, FaGooglePlay, FaLinux, FaWindows } from 'react-icons/fa6';
import { SiHuawei } from 'react-icons/si';
import { BOOKING_URL } from '@/lib/booking';

const platforms = [
  { id: 'windows', name: 'Windows', icon: FaWindows, summary: 'Desktop app in preparation' },
  { id: 'macos', name: 'macOS', icon: FaApple, summary: 'Mac app in preparation' },
  { id: 'linux', name: 'Linux', icon: FaLinux, summary: 'Desktop app in preparation · Edge beta available separately' },
  { id: 'google-play', name: 'Google Play', icon: FaGooglePlay, summary: 'Android release in preparation' },
  { id: 'app-store', name: 'Apple App Store', icon: FaApple, summary: 'iPhone and iPad release in preparation' },
  { id: 'appgallery', name: 'Huawei AppGallery', icon: SiHuawei, summary: 'Huawei release in preparation' },
];

export function DownloadOptions() {
  const [openPlatform, setOpenPlatform] = useState('windows');
  return <div className="download-list" aria-label="SaaSolution Drive release availability">
    {platforms.map((platform, index) => {
      const isOpen = openPlatform === platform.id;
      const Icon = platform.icon;
      const panelId = 'download-panel-' + platform.id;
      return <article className={'download-platform ' + (isOpen ? 'open' : '')} key={platform.id}>
        <button className="download-toggle" type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setOpenPlatform(isOpen ? '' : platform.id)}>
          <span className="download-number">{String(index + 1).padStart(2, '0')}</span>
          <span className="platform-icon" aria-hidden="true"><Icon /></span>
          <span className="download-name"><b>{platform.name}</b><small>{platform.summary}</small></span>
          <span className="download-action">Availability <i aria-hidden="true">{isOpen ? '−' : '+'}</i></span>
        </button>
        <div className="download-panel" id={panelId} hidden={!isOpen}>
          <div className="download-panel-copy">
            <p>A public {platform.name} release is not available yet. Verified installers, supported system requirements and direct store listings will appear here when published.</p>
            <small>No download or installation is required to discuss your requirements with us.</small>
          </div>
          <a className="platform-download-button" href={BOOKING_URL}><span>Discuss Drive availability</span><i aria-hidden="true">↗</i></a>
          {platform.id === 'linux' && <p className="release-status">Looking for the separate server product? <Link href="/drive/edge/beta">Apply for the Drive Edge Linux beta →</Link></p>}
        </div>
      </article>;
    })}
  </div>;
}
