import { marked } from "marked";
import striptags from "striptags";

/** The number of words in a note as a reader sees it, without the Markdown syntax. */
export const countWords = (markdownString: string): number => {
  const htmlString = marked.parse(markdownString, { async: false });
  const plainText = striptags(htmlString as string);
  const words = plainText
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((word) => word !== "");
  return words.length;
};
