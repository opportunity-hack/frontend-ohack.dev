import React from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { RefinedPage, PageMasthead } from "../../components/design/RefinedPage";
import { Eyebrow } from "../../components/design/refined";
import { DonateLink } from "../../components/design/DonateNudge";
import JoinClass from "../../components/Learn/JoinClass";
import { LESSONS } from "../../components/Learn/lessonRegistry";
import { learnSeoProps } from "../../components/Learn/learnSeo";

const CANONICAL = "https://www.ohack.dev/learn";

const HOW_IT_WORKS = [
  ["Nothing to install", "Python runs right in your browser. No account, no download."],
  ["Level up as you go", "Each lesson is a handful of small levels. Finish one, unlock the next."],
  ["Real tools, real code", "By the last level your own code is calling a real AI over the internet."],
];

export default function LearnIndex() {
  const router = useRouter();
  return (
    <RefinedPage>
      <PageMasthead
        eyebrow="Learn with Opportunity Hack"
        title="Learn to code,"
        italic="one level at a time."
        lead="Short, hands-on coding lessons our volunteers teach in classrooms. In class today? Type your first name and the passcode from your teacher."
      />

      <div
        style={{
          display: "grid",
          gap: "32px 40px",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
          alignItems: "start",
          marginTop: 32,
        }}
      >
        <JoinClass onJoined={(session) => router.push(`/learn/${session.lesson}`)} />

        <section aria-labelledby="learn-lessons-heading">
          <Eyebrow>Lessons</Eyebrow>
          <h2 id="learn-lessons-heading" className="ohx-display" style={{ fontSize: 26, marginTop: 8 }}>
            What you can build
          </h2>
          <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
            {Object.values(LESSONS).map((lesson) => (
              <Link
                key={lesson.slug}
                href={`/learn/${lesson.slug}`}
                className="ohx-card ohx-card--hover"
                style={{ display: "block", padding: "18px 20px", textDecoration: "none", color: "inherit" }}
              >
                <span className="ohx-eyebrow">{lesson.eyebrow}</span>
                <span className="ohx-display" style={{ display: "block", fontSize: 21, marginTop: 6 }}>
                  {lesson.title}
                </span>
                <span style={{ display: "block", marginTop: 6, fontSize: 15.5, color: "var(--muted)" }}>
                  {lesson.summary}
                </span>
                <span style={{ display: "block", marginTop: 10, fontSize: 14, color: "var(--brand)" }}>
                  {lesson.levels.length} levels <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section aria-labelledby="learn-how-heading" style={{ marginTop: 56 }}>
        <Eyebrow>How it works</Eyebrow>
        <h2 id="learn-how-heading" className="ohx-display" style={{ fontSize: 26, marginTop: 8 }}>
          Built for a class period
        </h2>
        <div
          style={{
            display: "grid",
            gap: "20px",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
            marginTop: 16,
          }}
        >
          {HOW_IT_WORKS.map(([title, body]) => (
            <div key={title} className="ohx-card" style={{ padding: "18px 20px" }}>
              <h3 className="ohx-display" style={{ fontSize: 19, margin: 0 }}>
                {title}
              </h3>
              <p style={{ margin: "8px 0 0", fontSize: 15.5, color: "var(--muted)" }}>{body}</p>
            </div>
          ))}
        </div>
        <p style={{ marginTop: 28, fontSize: 15, color: "var(--muted)", maxWidth: "62ch" }}>
          Opportunity Hack is a nonprofit where volunteers build software for other nonprofits.
          Teachers: want this in your classroom? <Link href="/contact" className="ohx-link">Get in touch</Link>.
          These lessons are free because of people who{" "}
          <DonateLink placement="learn">chip in</DonateLink>.
        </p>
      </section>
    </RefinedPage>
  );
}

// Static copy only — nothing is fetched, so this can never fail a build.
export const getStaticProps = async () => ({
  props: learnSeoProps({
    title: "Learn to Code in Your Browser - Free Python Lessons | Opportunity Hack",
    description:
      "Short, hands-on coding lessons taught by Opportunity Hack volunteers. Python runs in your browser - nothing to install - and each lesson levels up to a real API call to an AI model.",
    canonical: CANONICAL,
  }),
});
