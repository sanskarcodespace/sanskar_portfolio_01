import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Opening } from '@/components/Opening';
import { ThemeCord } from '@/components/ThemeCord';
import { work, profile } from '@/lib/profile';

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Opening />
      <Header />
      <ThemeCord />
      <main id="main">
        <Hero />
        <nav className="frame work-index" id="work" tabIndex={-1} aria-label="Selected work">
          {work.map((item) => (
            <a key={item.label} href={item.href}>
              <small>{item.label}</small>
              {item.name}
            </a>
          ))}
          <a href={profile.github}>
            <small>GitHub</small>All repositories
          </a>
        </nav>
      </main>
    </>
  );
}
