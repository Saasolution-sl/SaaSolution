'use client';

import Link from 'next/link';

import { BOOKING_URL } from '../../lib/booking';

export function AboutActions() {
  return (
    <div className="about-actions">
      <Link className="about-button" href="/products"><span>Explore our products</span><span aria-hidden="true">↗</span></Link>
      <a className="about-button about-button-outline" href={BOOKING_URL}><span>Book a meeting</span><span aria-hidden="true">↗</span></a>
    </div>
  );
}
