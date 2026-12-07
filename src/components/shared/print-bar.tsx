'use client';
import { Printer } from 'lucide-react';
import Link from 'next/link';

export const PrintBar = ({ back }: { back: string }) => (
  <div className="row sp noprint mb-4"><Link className="btn g s" href={back}>← Back to the project</Link><button className="btn" onClick={() => print()}><Printer size={16} aria-hidden /> Print or save as PDF</button></div>
);
