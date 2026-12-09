export const metadata = { title: "Privacy policy · Ad Launcher" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-slate-700">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">Privacy policy</h1>
      <p className="mt-2 text-sm text-slate-500">Ad Launcher is a private tool used by a single advertiser to launch their own ads.</p>
      <div className="mt-8 space-y-5 text-sm leading-relaxed">
        <section><h2 className="font-semibold text-ink">What we access</h2>
          <p>With your permission, the app reads files in Google Drive (read-only) that you choose to use as ad creatives, and manages ads in Meta ad accounts you have access to.</p></section>
        <section><h2 className="font-semibold text-ink">How data is used</h2>
          <p>Files you select are streamed directly from Google Drive to Meta to create ads. Files are not stored by the app, not shared with anyone else and not used for any other purpose. Google user data is used only to provide this feature.</p></section>
        <section><h2 className="font-semibold text-ink">What is stored</h2>
          <p>Encrypted access tokens, launch settings and launch history, so the app can work. Nothing is sold or shared with third parties.</p></section>
        <section><h2 className="font-semibold text-ink">Removing access</h2>
          <p>You can disconnect Google Drive or Meta at any time in the app&apos;s Settings, or revoke access in your Google account (myaccount.google.com/permissions) or Facebook settings.</p></section>
        <p className="text-xs text-slate-400">Ad Launcher is not affiliated with Google or Meta.</p>
      </div>
    </main>
  );
}
