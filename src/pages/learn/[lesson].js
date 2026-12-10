import React from "react";
import { RefinedRoot } from "../../components/design/refined";
import { BackLink, pageSectionStyle } from "../../components/design/RefinedPage";
import { DonateLink } from "../../components/design/DonateNudge";
import LearnClassroom from "../../components/Learn/LearnClassroom";
import { getLesson, LESSON_SLUGS } from "../../components/Learn/lessonRegistry";
import { learnSeoProps } from "../../components/Learn/learnSeo";

export default function LearnLessonPage({ lessonSlug }) {
  const lesson = getLesson(lessonSlug);
  if (!lesson) return null;
  return (
    <RefinedRoot>
      {/* Wider than a reading page: the code and its output sit side by side. */}
      <section
        className="ohx-wrap"
        style={{ ...pageSectionStyle, maxWidth: 1400, paddingBottom: 56 }}
      >
        <BackLink href="/learn">All lessons</BackLink>
        <header style={{ marginTop: 12 }}>
          <p className="ohx-eyebrow">{lesson.eyebrow}</p>
          <h1 className="ohx-display" style={{ fontSize: "clamp(30px, 4vw, 44px)", marginTop: 6 }}>
            {lesson.title}
          </h1>
          <p className="ohx-lead" style={{ marginTop: 8, maxWidth: "62ch" }}>
            {lesson.summary}
          </p>
        </header>

        <LearnClassroom lesson={lesson} />

        <p style={{ marginTop: 40, fontSize: 14, color: "var(--muted)", maxWidth: "70ch" }}>
          Your Python runs in your own browser - nothing you type is sent anywhere until your code
          makes its API call in Level 5. Built by Opportunity Hack volunteers.{" "}
          <DonateLink placement="learn_lesson">Help us teach more classes</DonateLink>.
        </p>
      </section>
    </RefinedRoot>
  );
}

export const getStaticPaths = async () => ({
  paths: LESSON_SLUGS.map((lesson) => ({ params: { lesson } })),
  fallback: false,
});

// Static copy only — nothing is fetched, so this can never fail a build.
export const getStaticProps = async ({ params }) => {
  const lesson = getLesson(params.lesson);
  if (!lesson) return { notFound: true };
  return {
    props: {
      lessonSlug: lesson.slug,
      ...learnSeoProps({
        title: lesson.seoTitle,
        description: lesson.seoDescription,
        canonical: `https://www.ohack.dev/learn/${lesson.slug}`,
      }),
    },
  };
};
