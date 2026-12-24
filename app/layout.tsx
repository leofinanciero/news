import "./style.css";
export const metadata = {
  title: "FlipNews",
  description: "Explore the news by topic.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US">
      <body>{children}</body>
    </html>
  );
}
