export const metadata = {
  title: "Fantasy Baseball Scout",
  description: "Verified fantasy baseball takes",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}