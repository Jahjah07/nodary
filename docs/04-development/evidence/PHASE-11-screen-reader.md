# Phase 11 screen-reader spot check

**Status: pending live verification.** The 24 axe scans, keyboard tests and accessibility-tree checks are recorded in the qualification report. This session checks the speech and focus that a person experiences on Windows. [Automated evidence](PHASE-11.md#accessibility-and-compatibility)

## Setup

1. Verify and start build `tpsAPblydJDdqVH0DyrBT` using the [candidate startup instructions](PHASE-11-pilot.md#run-the-exact-candidate-locally). Open it in a disposable Chrome or Edge profile with a blank diagram library. Use synthetic names and diagrams throughout.
2. Record the Windows build, browser version, reader name and its version where shown. For Windows Narrator, press **Windows+Ctrl+Enter**. If the shortcut is disabled, open Narrator settings with **Windows+Ctrl+N** and enable Narrator. Use **Tab** and **Shift+Tab** to check interactive focus. If Narrator captures arrow keys needed for a canvas or form interaction, toggle scan mode with **Narrator+Space**, repeat the action, and record the mode used. [Microsoft Narrator startup](https://support.microsoft.com/en-gb/accessibility/windows/narrator/chapter-1-introducing-narrator) · [Microsoft scan mode guide](https://support.microsoft.com/en-us/accessibility/windows/narrator/chapter-3-using-scan-mode)
3. For each row, record the actual spoken wording or its meaning, where focus landed, and whether the next action was possible by keyboard. Mark Pass, Fail or Blocked. Missing speech for an essential status, an unlabeled control, a keyboard trap or focus lost after closing a dialog is a failure for the affected check.

| Check | Action and expected observation | Actual speech, focus and result |
|---|---|---|
| Library and reopening | Tab through the library and find New diagram and Import JSON by name. Create a diagram, return to the library, then open its named row. Listen for the active page and the diagram name. | |
| New diagram | Open New diagram. Verify the dialog name, diagram name field, starting point and Create action. Cancel once with Escape and confirm focus returns to New diagram. Open it again and create a blank diagram. | |
| Insert and select | Use the component library to insert a Start/End and Process by keyboard. Use Find an object to select each component. Verify meaningful object names and an intelligible selection or editing context. | |
| Connect | Select Start/End and open Connect to…. Verify the dialog title, source point, target component and target point announcements. Select Process, complete the connection, then reopen and cancel to check restored focus. | |
| Properties and labels | Edit a label and one numeric property from the inspector. Commit a valid label, then cancel a second edit. Verify field names, values and usable focus after each action. | |
| Save status | Make a valid edit and wait for the acknowledged save. Listen for the save state and confirm Saved locally is spoken or readily discoverable by keyboard. Reopen the diagram and verify the change is present. | |
| Error and recovery | Select a malformed synthetic file containing an opening bracket only. Verify the import alert is announced and cancellation returns focus. Then open the same synthetic diagram in two tabs. Save a change in the second, then return to the first without reloading. Verify the conflict warning and the names of the available recovery actions. Choose Reload latest and confirm the saved revision is displayed. If the conflict cannot be reproduced, record that row as Blocked. | |
| Import, export and focus return | Import a valid editable JSON backup and open its independent copy. Open Export, verify format, filename and action names, then download a file. Listen for Download started. Close the dialog and verify focus returns to Export. | |

Build ______ · Windows ______ · Browser ______ · Reader and version ______ · Date ______

Send the completed observations and any reproducible failures for reconciliation against NFR-05 and RG-04. Keep this session separate from the representative usability pilot.
