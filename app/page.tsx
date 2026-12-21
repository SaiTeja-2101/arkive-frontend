import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { ArrowUp, Plus, Play } from "lucide-react";
import { AccountAction, LandingHeader, SessionProvider, SignInNotice, Wordmark } from "@/components/landing/Header";
import { ProductTour, WorkspaceShot } from "@/components/landing/ProductTour";
import styles from "@/components/landing/coast.module.css";

const title = "Arkive — Find files by what’s inside";
const description = "Search inside screenshots and documents, copy text from images and ask Atlas questions with citations. Explore Arkive with a guided demo.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", siteName: "Arkive" },
};

const questions = [
  ["Can I explore Arkive without an account?", "Yes. The guided tour uses sample files and screenshots from Arkive. Sign in with Google when you’re ready to upload your own files."],
  ["Can I search for words in an image?", "Once Arkive has read the text in a supported image, you can search for those words and copy the transcript. Small or blurry text can be missed, so check the preview if a detail matters."],
  ["Can I check an answer from Atlas?", "Select a citation to read the passage behind an answer. When page information is available for a text-based PDF, Arkive also opens the cited page. You can also open the original file."],
  ["Will Arkive rename my files automatically?", "Arkive can sort uploads into collections automatically. You decide whether to approve, edit or skip a suggested name. History lets you undo an approval if the file and its collections haven’t changed since."],
  ["What’s included for free?", "Your account includes 5 GB of storage, search, saved views and upload review. AI features such as Atlas have daily usage limits."],
];

export default function Home() {
  return (
    <SessionProvider>
      <div className={styles.page} id="top">
        <a className={styles.skip} href="#main">Skip to content</a>
        <LandingHeader />
        <Suspense fallback={null}><SignInNotice /></Suspense>
        <main id="main">
          <section className={styles.hero} aria-labelledby="headline">
            {/* In dark mode the two printing inks become warm ivory and vermilion.
                The white paper maps to black, transparent with screen blending. */}
            <svg width="0" height="0" aria-hidden="true" className={styles.palette}>
              <filter id="night-ink" colorInterpolationFilters="sRGB">
                <feColorMatrix type="matrix" values="
                  -.34 -.12 -1 0 1.46
                  -.5 0 -.5 0 1
                  -.58 0 -.18 0 .76
                  0 0 0 1 0" />
              </filter>
            </svg>
            <div className={styles.intro}>
              <h1 id="headline">Find files by<br /><em>what’s inside.</em></h1>
              <p>Search your screenshots and documents. Ask a question and jump straight to the page that answers it.</p>
              <div className={styles.actions}>
                <AccountAction />
                <a className={styles.secondary} href="#demo"><Play size={15} fill="currentColor" />Try the demo</a>
              </div>
            </div>
            <div className={styles.sea}>
              <Image className={styles.engraving} src="/landing/inlet.webp" alt="" width={2172} height={724} unoptimized preload />
              <span className={styles.lantern} aria-hidden="true" />
            </div>
          </section>
          <div className={styles.wrap}>
            <ProductTour />
            <section className={styles.features} id="features" aria-labelledby="features-title">
              <h2 id="features-title">A little less filing.</h2>
              <div className={styles.pair}>
                <article>
                  <div className={styles.print}>
                    <WorkspaceShot name="review" alt="Upload review suggests changing Screenshot (38).png to Workshop announcement.png and shows the words behind the suggestion." />
                  </div>
                  <h3>Give uploads a useful name</h3>
                  <p>Arkive suggests a name and shows the words that inspired it. Approve it, edit it, or keep the original.</p>
                </article>
                <article>
                  <div className={styles.print}>
                    <WorkspaceShot name="views" alt="Saved views for images with text uploaded this week and project briefs." />
                  </div>
                  <h3>Save searches that stay current</h3>
                  <p>Save a view for images with text uploaded this week. New screenshots appear there as soon as Arkive reads them.</p>
                </article>
              </div>
            </section>
            <section className={styles.faq} id="faq" aria-labelledby="questions">
              <h2 id="questions">Good to know.</h2>
              <div>
                {questions.map(([question, answer]) => (
                  <details key={question}>
                    <summary>{question}<Plus size={19} /></summary>
                    <p>{answer}</p>
                  </details>
                ))}
              </div>
            </section>
            <section className={styles.start} id="pricing" aria-labelledby="start-heading">
              <div>
                <h2 id="start-heading">Start with <em>5 GB free.</em></h2>
                <p>Keep class notes, project briefs and screenshots in one searchable workspace.</p>
                <AccountAction />
              </div>
              <Image className={styles.engraving} src="/landing/paper-boat.webp" alt="" width={1080} height={540} unoptimized />
            </section>
          </div>
        </main>
        <footer className={styles.footer}>
          <div className={styles.wrap}>
            <Wordmark />
            <span>© {new Date().getFullYear()} Arkive</span>
            <a href="#top">Back to top <ArrowUp size={15} /></a>
          </div>
        </footer>
      </div>
    </SessionProvider>
  );
}
