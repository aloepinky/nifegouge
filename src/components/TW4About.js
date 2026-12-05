import React, { useEffect } from 'react';
import AboutPage from './about/AboutPage.js';
import { aboutTabs } from './about/tabs.js';
import { EpStats, BriefStats, SyllabusStats } from './about/SchoolStats.js';
import { PLATFORMS as ALL_PLATFORMS } from './about/platforms.js';

const PLATFORMS = ALL_PLATFORMS.tw4;
// Counted from the limits sheet (TW4Limits.js), so the sentences below follow it.
const LIMITS = PLATFORMS[0].limits;

// What this page says about each Primary tab. The order and the names come from the program's
// tab list in programs.js, which the top bar reads too — see about/tabs.js.
const CONTENT = {
  '/primary/eps-limits': {
    stats: <EpStats platforms={PLATFORMS} />,
    icon: 'eps',
    blurb: `Fly the EPs and Quadfold through a clickable T-6 cockpit, then run all ${LIMITS} limits.`,
    more: [
      'The EPs/Cockpit tab is an interactive T-6 cockpit poster for Emergency Procedures and Quadfold checklists. Clicking through the actual controls builds spatial awareness for where they are and starts developing flow. Integrated Notes Warnings Cautions, expanded checklist items and non-memory items are a click away, or use Simple Mode to review EPs and NWCs without the cockpit.',
      `The Limits tab is a virtual T-6B Operating Limitations table. Test yourself or learn the limits by revealing the answers when stuck. See if you can answer all ${LIMITS} in a random order!`,
    ],
  },
  '/primary/docs': {
    icon: 'docs',
    blurb: 'Gouge, study guides and references shared by fellow students.',
    more: [
      'The Docs page is a community-driven library of primary study materials. Find gouge, study guides, and useful references shared by fellow students.',
    ],
  },
  '/primary/discuss': {
    stats: <SyllabusStats school="Primary" />,
    icon: 'discuss',
    blurb: 'Every JPPT discuss item, cited to the pubs and editable by anyone.',
    more: [
      'A Wikipedia style compendium of the discussion items in primary. Each item can be found through search, the JPPT flow chart, or an event list. Each page is built from the pubs — NATOPS, the FTIs, the course rules and the squadron SOPs — with a citation on every block, so you can verify the information yourself.',
      'Anyone can edit any content, with a full history available to track changes. That way the community can ensure all content is up to date and accurate. Please help future SNAs and make changes where you see fit.',
    ],
  },
  '/primary/briefs': {
    stats: <BriefStats school="Primary" />,
    icon: 'brief',
    blurb: 'Practice the Fam and Form NATOPS brief; the TOLD card fills itself.',
    more: [
      'The Briefs page allows you to practice the NATOPS brief for both Fam and Form. Clicking on a briefing item will reveal the associated expanded brief item in case you need a refresher or want to learn what is expected of you. The TOLD card table automatically generates your TOLD card values to get you instantly ready for your brief.',
    ],
  },
  '/primary/courserules': {
    icon: 'map',
    blurb: 'The Corpus Christi course rules on an interactive map, with the official text.',
    more: [
      "The Course Rules page integrates an interactive course rule map with official text to help you build visual intuition while studying. You can build hypothetical flight paths and test yourself on associated course rules as you progress, quiz yourself on specific areas, or freely explore the Corpus Christi area's course rules.",
    ],
  },
  '/primary/practice': {
    icon: 'flight',
    blurb: 'Fly a whole FAM flight step by step: course rules, comms, checklists and maneuvers.',
    more: [
      'The Practice Flight page chair flies an entire TW4 fam flight. Emphasis is placed on course rules, proper comms, checklist timing and maneuver flow.',
      'It is new and needs testing by the community. If something is wrong, use Copy flight path and paste it into the feedback form at the bottom of the page',
    ],
  },
  '/primary/inav': {
    icon: 'hsi',
    blurb: 'Fly radial intercepts, point-to-point, arcs and holding on a T-6B HSI.',
    more: [
      'The Instrument Navigation page puts you near the Corpus Christi VORTAC, on the sectional, with a clearance to fly: intercept a radial, proceed direct to a radial/DME fix, fly an arc or enter a hold. Finish one and the next follows on from where you are; pick one kind of task or a mix of them. Slew your heading, press play and turn at half or full standard rate on an HSI drawn from NATOPS, with a map above it to show where you really went. Hints add an eighths ruler for the pencil method, the pencil itself, a 20° arc that holds the heading to the fix, the lead point DME and lead radial, and the holding pattern and its entry.',
    ],
  },
  '/primary/systems': {
    icon: 'systems',
    blurb: 'Six live T-6B schematics: hydraulics, prop, oil, electrical, OBOGS, fuel.',
    more: [
      'The Systems page features interactive diagrams for T-6B aircraft systems. Explore hydraulics, electrical, and more systems to come with annotated schematics that let you trace flows, understand relationships between components, and build systems knowledge for your systems briefs.',
    ],
  },
  '/primary/jetlog': {
    icon: 'jetlog',
    blurb: 'A jet log and 1801 flight plan, interpolated from the NATOPS tables.',
    more: [
      'The Jet Log page instantly generates a Jet Log and 1801 flight plan, automatically using and interpolating the appropriate NATOPS tables and referencing General Planning chapter 4. Makes flight planning take a fraction of the time!',
    ],
  },
};

function TW4About() {
  // Preload images for EPs page to reduce load times
  useEffect(() => {
    const imagesToPreload = [
      '/images/croptop.webp',
      '/images/left.webp',
      '/images/right.webp',
      '/images/stick.webp'
    ];

    imagesToPreload.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  return (
    <AboutPage
      title={<>Welcome to <em>Primary</em></>}
      intro="T-6B Primary training tools, built from a TW4 perspective."
      photo="/images/t6b.webp"
      photoAlt="A T-6B Texan II"
      tabs={aboutTabs('tw4', CONTENT)}
      explainer={
        <>
          <p>
            This section is dedicated to Primary training resources. It was made from a TW4 perspective
            so may have some inaccuracies for TW5.
          </p>
          <p>
            This is a work in progress. More pages and content will be added over time. If you see any
            bugs PLEASE reach out personally at pinksheetmafia@gmail.com
          </p>
          <p>
            If you're comfortable with code, contribute directly via our{' '}
            <a
              href="https://github.com/aloepinky/nifegouge"
              target="_blank"
              rel="noopener noreferrer"
              className="about-link"
            >
              open-source GitHub repo
            </a>.
          </p>
          <p>Thanks,<br />PinkSheetMafia</p>
        </>
      }
    />
  );
}

export default TW4About;
