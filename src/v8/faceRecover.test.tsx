/** m255 (29 Nov): same-face screens (A) and "Welcome back" (C rule 1), one language at a time; turn hint (B). */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RecoverPanel, RefusedPanel, TurnHead } from './V5VerifyAws';
import { V5_L } from './v5Strings';

const TH = (en: string) => V5_L.th[en] || en;
const EN = (en: string) => en;

describe('same face (A) · welcome back (C)', () => {
  it('A in Thai: the message and only "Talk to the team" (no retry, no note box)', async () => {
    const send = vi.fn().mockResolvedValue('SENT');
    render(<div className="v8-app-root"><RefusedPanel L={TH} onClose={() => undefined} send={send} /></div>);
    expect(document.querySelector('#verifyRefused h2')).toHaveTextContent('ใบหน้านี้มีบัญชีกริ๊ง! อยู่แล้ว');
    expect(screen.getByText('หนึ่งคน หนึ่งบัญชี')).toBeInTheDocument();
    const btns = [...document.querySelectorAll('#verifyRefused .kfv2-acts button')];
    expect(btns.map((b) => b.textContent)).toEqual(['คุยกับทีมงาน']);
    expect(document.querySelector('textarea')).toBeNull();
    expect(document.body.textContent).not.toMatch(/[A-Za-z]{4,}/);   // Thai mode: Thai only
    fireEvent.click(btns[0]);
    await waitFor(() => expect(document.getElementById('verifyAppealSent')).toBeInTheDocument());
    expect(send).toHaveBeenCalled();
  });
  it('A in English', () => {
    render(<div className="v8-app-root"><RefusedPanel L={EN} onClose={() => undefined} send={vi.fn()} /></div>);
    expect(document.body.textContent).toContain('This face already has a Kring account');
    expect(document.body.textContent).toContain('One person, one account.');
    expect(document.getElementById('verifyAppeal')).toHaveTextContent('Talk to the team');
  });
  it('C rule 1: Welcome back with the masked sign-in (email) / LINE', () => {
    const { unmount } = render(<div className="v8-app-root"><RecoverPanel L={EN} onClose={() => undefined} login={{ method: 'email', hint: 'b•••@gmail.com' }} send={vi.fn()} /></div>);
    expect(document.querySelector('#verifyRecover h2')).toHaveTextContent('Welcome back! You already have an account');
    expect(document.getElementById('verifyRecoverHow')).toHaveTextContent('You signed in with emailb•••@gmail.com');
    expect(document.getElementById('verifyRecoverGo')).toHaveTextContent('Sign in with email');
    unmount();
    render(<div className="v8-app-root"><RecoverPanel L={TH} onClose={() => undefined} login={{ method: 'line' }} send={vi.fn()} /></div>);
    expect(document.getElementById('verifyRecoverGo')).toHaveTextContent('เข้าสู่ระบบด้วย LINE');
    expect(document.getElementById('verifyRecoverHow')).toHaveTextContent('คุณเคยเข้าสู่ระบบด้วย LINE');
    expect(document.body.textContent).not.toMatch(/Sign in|Welcome|account/);
  });
  it('B: the head turns the way of the arrow (far ear on the other side)', () => {
    const { container } = render(<svg><TurnHead dir="left" /></svg>);
    expect(container.querySelector('.kfa-head.left .kfa-head-ear')?.getAttribute('cx')).toBe('35');
  });
});
