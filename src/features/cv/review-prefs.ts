const GROUPS_KEY = "cv-redactor:review-groups"

/** The last Expand all / Collapse all choice in the review sidebar. */
export type GroupsChoice = "expanded" | "collapsed"

/** Groups start collapsed until the user picks Expand all. */
export function storedGroupsChoice(): GroupsChoice {
  try {
    return localStorage.getItem(GROUPS_KEY) === "expanded" ? "expanded" : "collapsed"
  } catch {
    return "collapsed"
  }
}

export function storeGroupsChoice(choice: GroupsChoice): void {
  try {
    localStorage.setItem(GROUPS_KEY, choice)
  } catch {
    // Private mode: the choice just lasts for this page.
  }
}
