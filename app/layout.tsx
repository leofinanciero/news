import "./style.css";
export const metadata = {
  title: "FlipNews · Tu revista",
  description: "Explora la actualidad por tema.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
