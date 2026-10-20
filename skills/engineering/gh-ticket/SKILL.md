---
name: gh-ticket
description: Create a GitHub issue (ticket) in a ThinkUp-Technologies repo so it lands on a developer's board — in the ThinkUp Tech project and assigned. Use whenever a ticket, issue, or bug report is to be filed on GitHub.
argument-hint: "What the ticket is about; the repo and the assignee when not the current repo and Caleb"
---

# GitHub Ticket

Every developer at ThinkUp Tech works from one GitHub project, **ThinkUp Tech** (org project 2, formerly "Contractors Cloud"), and each developer's board inside it is a view filtered by **Assignees**. So an issue is visible to a developer only when both hold: it is an item in that project, and that developer is assigned to it. An issue sitting in the right repo without those two is **invisible**: no board shows it, no automation adds it to the project later, and new items arrive with no Status. A ticket is therefore not created when `gh issue create` returns a URL; it is created when the project and the assignee are verified on it.

Use the `gh` CLI. It is logged in as Caleb with the `project` scope, which adding an issue to the project requires.

## Steps

1. **Resolve the inputs.** Three things come from Caleb's request or the session: the repo, the assignee, and the content. Repo: the one Caleb named, else the repo of the working directory (`git remote get-url origin`); it must be under `ThinkUp-Technologies`. Assignee: the roster login for the person Caleb named, else `calebwaldner`. Content: a title that states the symptom or the change, and a body written for a reader with none of this session's context. Done when all three are in hand. A repo outside the org, or a name outside the roster, goes back to Caleb as a question with nothing created.

2. **Create** in one command:

   ```sh
   gh issue create --repo ThinkUp-Technologies/<repo> \
     --title "<title>" --body-file <path> \
     --assignee <login> --project "ThinkUp Tech"
   ```

   Add `--label` and `--milestone` only when Caleb named them. Done when the command prints the issue URL.

3. **Verify** the two essentials on the issue it printed:

   ```sh
   gh issue view <url> --json projectItems,assignees
   ```

   Done when `projectItems` contains `"title": "ThinkUp Tech"` and `assignees` contains the login. If either is missing, repair with `gh issue edit <url> --add-project "ThinkUp Tech"` or `--add-assignee <login>` and verify again.

4. **Set Status** only when Caleb named one, using the commands under Reference. Done when `projectItems[].status.name` in the verify output matches.

5. **Report** the issue URL, the repo, the assignee, and the status (or that it has none).

## Rules

- **The roster is fixed.** Caleb → `calebwaldner`, Denis → `denisrpriebe`, Dwight → `thinkuptech`. Dwight's login is not derivable from his name, which is why it is cached here. Any other name is a question for Caleb, because that person's board setup is unknown.
- **Metadata only as named.** Labels, milestone, status, priority: pass through what Caleb said and leave the rest empty. An invented label or status routes the ticket wrong; an empty one gets triaged by a human who can see it.
- **The body is for Denis or Dwight.** They open it cold. Carry the file paths, the reproduction, and what this session already knows into the body itself; "see above" and "as discussed" point at nothing.
- **Verification is the done-condition.** `--project` can fail quietly (title mismatch, missing scope), and nothing downstream repairs it. The URL alone proves nothing.

## Reference

| Thing | Value |
|---|---|
| Org | `ThinkUp-Technologies` |
| Project | **ThinkUp Tech**, org project 2, https://github.com/orgs/ThinkUp-Technologies/projects/2 |
| Project node id | `PVT_kwDOAqN9IM4Bd8f7` |
| Status field id | `PVTSSF_lADOAqN9IM4Bd8f7zhYaTSg` |
| Status options | Backlog `47a12e2a` · In Triage `5e3cefda` · Todo `e5984d2c` · In Progress `020871c5` · In QA `bf9134ec` · Ready for Prod `0059b2c1` · Done `4d8cd45f` · Post-Classic `dea6187a` |

**Setting Status.** The project item id is distinct from the issue id, so look it up first:

```sh
ITEM=$(gh api graphql -f query='{ repository(owner:"ThinkUp-Technologies", name:"<repo>") { issue(number:<n>) { projectItems(first:5) { nodes { id project { number } } } } } }' \
  --jq '.data.repository.issue.projectItems.nodes[] | select(.project.number==2) | .id')
gh project item-edit --project-id PVT_kwDOAqN9IM4Bd8f7 --id "$ITEM" \
  --field-id PVTSSF_lADOAqN9IM4Bd8f7zhYaTSg --single-select-option-id <option id>
```
