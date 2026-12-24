import { beforeEach, afterEach, describe, expect, test } from "vitest";
import "./bible-verse-blockquote";
import type { BibleVerseBlockquote } from "./bible-verse-blockquote";
import { findBibleTranslationByAbbreviation } from "../data/bible-translation-model";

function stripExpressionComments(html: string) {
  return html.replaceAll(/<!--\?lit\$[0-9]+\$-->|<!--\??-->/g, "");
}

function convertBibleVerseHTMLToText(htmlContentString: string) {
  const divElement = document.createElement("div");
  divElement.innerHTML = htmlContentString;

  for (const elementToRemove of divElement.querySelectorAll(".hidden")) {
    elementToRemove.remove();
  }

  return [...divElement.children]
    .map((childElement) => {
      if (childElement.nodeName === "P") {
        // browsers render two spaces as a single space
        // so its safe to ignore double spaces
        return childElement.textContent!.trim().replaceAll("  ", " ");
      }
      throw new Error(
        `Unexpected element in verse html "${childElement.nodeName}"`,
      );
    })
    .join(" ");
}

describe("<bible-verse-blockquote>", () => {
  let element: BibleVerseBlockquote;

  beforeEach(() => {
    element = document.createElement(
      "bible-verse-blockquote",
    ) as BibleVerseBlockquote;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  async function renderAndAssertVerse({
    bibleId,
    content,
    expectedHtml,
    expectedText,
    displayVerseNumbers = false,
    includeChapterLabels = false,
  }: {
    bibleId: string;
    content: BibleVerseBlockquote["content"];
    expectedHtml: string;
    expectedText: string;
    displayVerseNumbers?: boolean;
    includeChapterLabels?: boolean;
  }) {
    element.bibleId = bibleId;
    element.displayVerseNumbers = displayVerseNumbers;
    element.includeChapterLabels = includeChapterLabels;
    element.content = content;

    await element.updateComplete;

    const container = element.shadowRoot!.querySelector(
      ".scripture-styles",
    ) as HTMLSpanElement;
    const rawHtml = container.getHTML();

    expect(stripExpressionComments(rawHtml).trim()).toBe(expectedHtml);
    expect(convertBibleVerseHTMLToText(rawHtml)).toBe(expectedText);
  }

  describe("NKJV", () => {
    const { id: bibleId } = findBibleTranslationByAbbreviation("NKJV");

    test("should render John 3:16-17", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: { style: "p" },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: { number: "16", style: "v", sid: "JHN 3:16" },
              items: [{ text: "16", type: "text" }],
            },
            {
              name: "char",
              type: "tag",
              attrs: { style: "wj" },
              items: [
                {
                  text: "For God so loved the world that He gave His only begotten",
                  type: "text",
                  attrs: { verseId: "JHN.3.16", verseOrgIds: ["JHN.3.16"] },
                },
              ],
            },
            {
              text: " ",
              type: "text",
              attrs: { verseId: "JHN.3.16", verseOrgIds: ["JHN.3.16"] },
            },
            {
              name: "char",
              type: "tag",
              attrs: { style: "wj" },
              items: [
                {
                  text: "Son, that whoever believes in Him should not perish but have everlasting life.",
                  type: "text",
                  attrs: { verseId: "JHN.3.16", verseOrgIds: ["JHN.3.16"] },
                },
              ],
            },
            {
              text: " ",
              type: "text",
              attrs: { verseId: "JHN.3.16", verseOrgIds: ["JHN.3.16"] },
            },
            {
              name: "verse",
              type: "tag",
              attrs: { number: "17", style: "v", sid: "JHN 3:17" },
              items: [{ text: "17", type: "text" }],
            },
            {
              name: "char",
              type: "tag",
              attrs: { style: "wj" },
              items: [
                {
                  text: "For God did not send His Son into the world to condemn the world, but that the world through Him might be saved.",
                  type: "text",
                  attrs: { verseId: "JHN.3.17", verseOrgIds: ["JHN.3.17"] },
                },
              ],
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="p"><span class=" v hidden " data-number="16" data-sid="JHN 3:16">16</span><span class="wj"><span>For God so loved the world that He gave His only begotten </span></span><span> </span><span class="wj"><span>Son, that whoever believes in Him should not perish but have everlasting life. </span></span><span> </span><span class=" v hidden " data-number="17" data-sid="JHN 3:17">17</span><span class="wj"><span>For God did not send His Son into the world to condemn the world, but that the world through Him might be saved. </span></span></p>',
        expectedText:
          "For God so loved the world that He gave His only begotten Son, that whoever believes in Him should not perish but have everlasting life. For God did not send His Son into the world to condemn the world, but that the world through Him might be saved.",
      });

      // should render the verse numbers
      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: true,
        content,
        expectedHtml:
          '<p class="p"><span class="v" data-number="16" data-sid="JHN 3:16">16</span><span class="wj"><span>For God so loved the world that He gave His only begotten </span></span><span> </span><span class="wj"><span>Son, that whoever believes in Him should not perish but have everlasting life. </span></span><span> </span><span class="v" data-number="17" data-sid="JHN 3:17">17</span><span class="wj"><span>For God did not send His Son into the world to condemn the world, but that the world through Him might be saved. </span></span></p>',
        expectedText:
          "16For God so loved the world that He gave His only begotten Son, that whoever believes in Him should not perish but have everlasting life. 17For God did not send His Son into the world to condemn the world, but that the world through Him might be saved.",
      });
    });

    test("should render Revelation 4:11", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q1",
          },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: {
                number: "11",
                style: "v",
                sid: "REV 4:11",
              },
              items: [
                {
                  text: "11",
                  type: "text",
                },
              ],
            },
            {
              text: "“You",
              type: "text",
              attrs: {
                verseId: "REV.4.11",
                verseOrgIds: ["REV.4.11"],
              },
            },
            {
              text: "are worthy, O Lord,",
              type: "text",
              attrs: {
                verseId: "REV.4.11",
                verseOrgIds: ["REV.4.11"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q2",
            vid: "REV 4:11",
          },
          items: [
            {
              text: "To receive glory and honor and power;",
              type: "text",
              attrs: {
                verseId: "REV.4.11",
                verseOrgIds: ["REV.4.11"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q2",
            vid: "REV 4:11",
          },
          items: [
            {
              text: "For You created all things,",
              type: "text",
              attrs: {
                verseId: "REV.4.11",
                verseOrgIds: ["REV.4.11"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q2",
            vid: "REV 4:11",
          },
          items: [
            {
              text: "And by ",
              type: "text",
              attrs: {
                verseId: "REV.4.11",
                verseOrgIds: ["REV.4.11"],
              },
            },
            {
              text: "Your will they exist and were created.”",
              type: "text",
              attrs: {
                verseId: "REV.4.11",
                verseOrgIds: ["REV.4.11"],
              },
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="q1"><span class=" v hidden " data-number="11" data-sid="REV 4:11">11</span><span>“You </span><span>are worthy, O Lord, </span></p><p class="q2"><span>To receive glory and honor and power; </span></p><p class="q2"><span>For You created all things, </span></p><p class="q2"><span>And by </span><span>Your will they exist and were created.” </span></p>',
        expectedText:
          "“You are worthy, O Lord, To receive glory and honor and power; For You created all things, And by Your will they exist and were created.”",
      });
    });

    test("should render Acts 1:8", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "p",
          },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: {
                number: "8",
                style: "v",
                sid: "ACT 1:8",
              },
              items: [
                {
                  text: "8",
                  type: "text",
                },
              ],
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "wj",
              },
              items: [
                {
                  text: "But you shall receive power",
                  type: "text",
                  attrs: {
                    verseId: "ACT.1.8",
                    verseOrgIds: ["ACT.1.8"],
                  },
                },
              ],
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "wj",
              },
              items: [
                {
                  text: "when the Holy Spirit has come upon you; and",
                  type: "text",
                  attrs: {
                    verseId: "ACT.1.8",
                    verseOrgIds: ["ACT.1.8"],
                  },
                },
              ],
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "wj",
              },
              items: [
                {
                  text: "you shall be witnesses to Me in Jerusalem, and in all Judea and",
                  type: "text",
                  attrs: {
                    verseId: "ACT.1.8",
                    verseOrgIds: ["ACT.1.8"],
                  },
                },
              ],
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "wj",
              },
              items: [
                {
                  text: "Samaria, and to the",
                  type: "text",
                  attrs: {
                    verseId: "ACT.1.8",
                    verseOrgIds: ["ACT.1.8"],
                  },
                },
              ],
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "wj",
              },
              items: [
                {
                  text: "end of the earth.”",
                  type: "text",
                  attrs: {
                    verseId: "ACT.1.8",
                    verseOrgIds: ["ACT.1.8"],
                  },
                },
              ],
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="p"><span class=" v hidden " data-number="8" data-sid="ACT 1:8">8</span><span class="wj"><span>But you shall receive power </span></span><span class="wj"><span>when the Holy Spirit has come upon you; and </span></span><span class="wj"><span>you shall be witnesses to Me in Jerusalem, and in all Judea and </span></span><span class="wj"><span>Samaria, and to the </span></span><span class="wj"><span>end of the earth.” </span></span></p>',
        expectedText:
          "But you shall receive power when the Holy Spirit has come upon you; and you shall be witnesses to Me in Jerusalem, and in all Judea and Samaria, and to the end of the earth.”",
      });
    });
  });

  describe("NASB 1995", () => {
    const { id: bibleId } = findBibleTranslationByAbbreviation("NASB 1995");

    test("should render Psalm 23:1", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q",
          },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: {
                number: "1",
                style: "v",
                sid: "PSA 23:1",
              },
              items: [
                {
                  text: "1",
                  type: "text",
                },
              ],
            },
            {
              text: "The L",
              type: "text",
              attrs: {
                verseId: "PSA.23.1",
                verseOrgIds: ["PSA.23.1"],
              },
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "sc",
              },
              items: [
                {
                  text: "ord",
                  type: "text",
                  attrs: {
                    verseId: "PSA.23.1",
                    verseOrgIds: ["PSA.23.1"],
                  },
                },
              ],
            },
            {
              text: " is my shepherd,",
              type: "text",
              attrs: {
                verseId: "PSA.23.1",
                verseOrgIds: ["PSA.23.1"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q",
            vid: "PSA 23:1",
          },
          items: [
            {
              text: "I shall not want.",
              type: "text",
              attrs: {
                verseId: "PSA.23.1",
                verseOrgIds: ["PSA.23.1"],
              },
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="q"><span class=" v hidden " data-number="1" data-sid="PSA 23:1">1</span><span>The L</span><span class="sc"><span>ord</span></span><span> is my shepherd,</span></p><p class="q"><span>I shall not want.</span></p>',
        expectedText: "The Lord is my shepherd, I shall not want.",
      });
    });

    test("should render Jeremiah 32:17", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "p",
          },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: {
                number: "17",
                style: "v",
                sid: "JER 32:17",
              },
              items: [
                {
                  text: "17",
                  type: "text",
                },
              ],
            },
            {
              text: "‘Ah Lord G",
              type: "text",
              attrs: {
                verseId: "JER.32.17",
                verseOrgIds: ["JER.32.17"],
              },
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "sc",
              },
              items: [
                {
                  text: "od",
                  type: "text",
                  attrs: {
                    verseId: "JER.32.17",
                    verseOrgIds: ["JER.32.17"],
                  },
                },
              ],
            },
            {
              text: "! Behold, You have made the heavens and the earth by Your great power and by Your outstretched arm! Nothing is too difficult for You, ",
              type: "text",
              attrs: {
                verseId: "JER.32.17",
                verseOrgIds: ["JER.32.17"],
              },
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="p"><span class=" v hidden " data-number="17" data-sid="JER 32:17">17</span><span>‘Ah Lord G</span><span class="sc"><span>od</span></span><span>! Behold, You have made the heavens and the earth by Your great power and by Your outstretched arm! Nothing is too difficult for You, </span></p>',
        expectedText:
          "‘Ah Lord God! Behold, You have made the heavens and the earth by Your great power and by Your outstretched arm! Nothing is too difficult for You,",
      });
    });

    test("should render Luke 19:38", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "p",
          },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: {
                number: "38",
                style: "v",
                sid: "LUK 19:38",
              },
              items: [
                {
                  text: "38",
                  type: "text",
                },
              ],
            },
            {
              text: "shouting:",
              type: "text",
              attrs: {
                verseId: "LUK.19.38",
                verseOrgIds: ["LUK.19.38"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q",
            vid: "LUK 19:38",
          },
          items: [
            {
              text: "“B",
              type: "text",
              attrs: {
                verseId: "LUK.19.38",
                verseOrgIds: ["LUK.19.38"],
              },
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "sc",
              },
              items: [
                {
                  text: "lessed is the",
                  type: "text",
                  attrs: {
                    verseId: "LUK.19.38",
                    verseOrgIds: ["LUK.19.38"],
                  },
                },
              ],
            },
            {
              text: " K",
              type: "text",
              attrs: {
                verseId: "LUK.19.38",
                verseOrgIds: ["LUK.19.38"],
              },
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "sc",
              },
              items: [
                {
                  text: "ing who comes in the name of the",
                  type: "text",
                  attrs: {
                    verseId: "LUK.19.38",
                    verseOrgIds: ["LUK.19.38"],
                  },
                },
              ],
            },
            {
              text: " L",
              type: "text",
              attrs: {
                verseId: "LUK.19.38",
                verseOrgIds: ["LUK.19.38"],
              },
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "sc",
              },
              items: [
                {
                  text: "ord",
                  type: "text",
                  attrs: {
                    verseId: "LUK.19.38",
                    verseOrgIds: ["LUK.19.38"],
                  },
                },
              ],
            },
            {
              text: ";",
              type: "text",
              attrs: {
                verseId: "LUK.19.38",
                verseOrgIds: ["LUK.19.38"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q",
            vid: "LUK 19:38",
          },
          items: [
            {
              text: "Peace in heaven and glory in the highest!”",
              type: "text",
              attrs: {
                verseId: "LUK.19.38",
                verseOrgIds: ["LUK.19.38"],
              },
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="p"><span class=" v hidden " data-number="38" data-sid="LUK 19:38">38</span><span>shouting:</span></p><p class="q"><span>“B</span><span class="sc"><span>lessed is the</span></span><span> K</span><span class="sc"><span>ing who comes in the name of the</span></span><span> L</span><span class="sc"><span>ord</span></span><span>;</span></p><p class="q"><span>Peace in heaven and glory in the highest!”</span></p>',
        expectedText:
          "shouting: “Blessed is the King who comes in the name of the Lord; Peace in heaven and glory in the highest!”",
      });
    });
  });

  describe("BSB", () => {
    const { id: bibleId } = findBibleTranslationByAbbreviation("BSB");

    test("should render John 8:12", async () => {
      const content: BibleVerseBlockquote["content"] = [
        { name: "para", type: "tag", attrs: { style: "b" }, items: [] },
        {
          name: "para",
          type: "tag",
          attrs: { style: "m" },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: { number: "12", style: "v", sid: "JHN 8:12" },
              items: [{ text: "12", type: "text" }],
            },
            {
              text: "Once again, Jesus spoke to the people and said, “I am the light of the world. Whoever follows Me will never walk in the darkness, but will have the light of life.”",
              type: "text",
              attrs: { verseId: "JHN.8.12", verseOrgIds: ["JHN.8.12"] },
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="m"><span class=" v hidden " data-number="12" data-sid="JHN 8:12">12</span><span>Once again, Jesus spoke to the people and said, “I am the light of the world. Whoever follows Me will never walk in the darkness, but will have the light of life.”</span></p>',
        expectedText:
          "Once again, Jesus spoke to the people and said, “I am the light of the world. Whoever follows Me will never walk in the darkness, but will have the light of life.”",
      });
    });
  });

  describe("NIV", () => {
    const { id: bibleId } = findBibleTranslationByAbbreviation("NIV");

    test("should render John 8:12", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "p",
          },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: {
                number: "12",
                style: "v",
                sid: "JHN 8:12",
              },
              items: [
                {
                  text: "12",
                  type: "text",
                },
              ],
            },
            {
              text: "When Jesus spoke again to the people, he said, ",
              type: "text",
              attrs: {
                verseId: "JHN.8.12",
                verseOrgIds: ["JHN.8.12"],
              },
            },
            {
              name: "char",
              type: "tag",
              attrs: {
                style: "wj",
              },
              items: [
                {
                  text: "“I am the light of the world. Whoever follows me will never walk in darkness, but will have the light of life.”",
                  type: "text",
                  attrs: {
                    verseId: "JHN.8.12",
                    verseOrgIds: ["JHN.8.12"],
                  },
                },
              ],
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        content,
        expectedHtml:
          '<p class="p"><span class=" v hidden " data-number="12" data-sid="JHN 8:12">12</span><span>When Jesus spoke again to the people, he said, </span><span class="wj"><span>“I am the light of the world. Whoever follows me will never walk in darkness, but will have the light of life.”</span></span></p>',
        expectedText:
          "When Jesus spoke again to the people, he said, “I am the light of the world. Whoever follows me will never walk in darkness, but will have the light of life.”",
      });
    });

    test("should render Psalm 1:1", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "ie",
          },
          items: [],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "cl",
          },
          items: [
            {
              text: "Psalm 1",
              type: "text",
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q1",
          },
          items: [
            {
              name: "verse",
              type: "tag",
              attrs: {
                number: "1",
                style: "v",
                sid: "PSA 1:1",
              },
              items: [
                {
                  text: "1",
                  type: "text",
                },
              ],
            },
            {
              text: "Blessed is the one",
              type: "text",
              attrs: {
                verseId: "PSA.1.1",
                verseOrgIds: ["PSA.1.1"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q2",
            vid: "PSA 1:1",
          },
          items: [
            {
              text: "who does not walk in step with the wicked",
              type: "text",
              attrs: {
                verseId: "PSA.1.1",
                verseOrgIds: ["PSA.1.1"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q1",
            vid: "PSA 1:1",
          },
          items: [
            {
              text: "or stand in the way that sinners take",
              type: "text",
              attrs: {
                verseId: "PSA.1.1",
                verseOrgIds: ["PSA.1.1"],
              },
            },
          ],
        },
        {
          name: "para",
          type: "tag",
          attrs: {
            style: "q2",
            vid: "PSA 1:1",
          },
          items: [
            {
              text: "or sit in the company of mockers,",
              type: "text",
              attrs: {
                verseId: "PSA.1.1",
                verseOrgIds: ["PSA.1.1"],
              },
            },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        includeChapterLabels: false,
        content,
        expectedHtml:
          '<p class="cl hidden"><span>Psalm 1</span></p><p class="q1"><span class=" v hidden " data-number="1" data-sid="PSA 1:1">1</span><span>Blessed is the one</span></p><p class="q2"><span>who does not walk in step with the wicked</span></p><p class="q1"><span>or stand in the way that sinners take</span></p><p class="q2"><span>or sit in the company of mockers,</span></p>',
        expectedText:
          "Blessed is the one who does not walk in step with the wicked or stand in the way that sinners take or sit in the company of mockers,",
      });

      // should render the chapter label "Psalm 1"
      await renderAndAssertVerse({
        bibleId,
        displayVerseNumbers: false,
        includeChapterLabels: true,
        content,
        expectedHtml:
          '<p class="cl"><span>Psalm 1</span></p><p class="q1"><span class=" v hidden " data-number="1" data-sid="PSA 1:1">1</span><span>Blessed is the one</span></p><p class="q2"><span>who does not walk in step with the wicked</span></p><p class="q1"><span>or stand in the way that sinners take</span></p><p class="q2"><span>or sit in the company of mockers,</span></p>',
        expectedText:
          "Psalm 1 Blessed is the one who does not walk in step with the wicked or stand in the way that sinners take or sit in the company of mockers,",
      });
    });
  });

  describe("CEV", () => {
    const { id: bibleId } = findBibleTranslationByAbbreviation("CEV");

    test("should render optbreak as wbr inside section headings", async () => {
      const content: BibleVerseBlockquote["content"] = [
        {
          name: "para",
          type: "tag",
          attrs: { style: "s1" },
          items: [
            { text: "God's Way ", type: "text" },
            { name: "optbreak", type: "tag", attrs: {}, items: [] },
            { text: " of Accepting People", type: "text" },
          ],
        },
      ];

      await renderAndAssertVerse({
        bibleId,
        content,
        expectedHtml:
          '<p class="s1"><span>God\'s Way </span><wbr><span> of Accepting People</span></p>',
        expectedText: "God's Way of Accepting People",
      });
    });
  });
});
