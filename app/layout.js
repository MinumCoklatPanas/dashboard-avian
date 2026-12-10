import './globals.css';

export const metadata = {
  title: 'Dashboard Avian - Next.js',
  description: 'Converted HASIL_PRODUKSI and BACKORDER modules',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="light">
      <body className="bg-background text-on-surface font-body antialiased select-none custom-scrollbar">
        {children}
      </body>
    </html>
  );
}
