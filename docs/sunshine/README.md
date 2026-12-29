# Playing on the living room TV

For the owner, and for AI agents helping them. The game runs on the PC. **Sunshine** (on the PC) sends the
picture over the home network to **Moonlight** (an app on the TV), which sends the controller presses back.
Nothing in the game's code knows about any of this.

Agents: do the checks yourself and give the owner only the steps that need their hands. Problems are in
[troubleshooting.md](troubleshooting.md).

## Every time you play

1. **PC:** start the game with `npm run dev`, unless it is already running. Check that http://localhost:5280 opens.
2. **PC:** open it in Chrome on the **main monitor** and press **F11**. The TV shows the main monitor only.
3. **Controller:** press **PS** to wake it. Plugged into the PC by USB also works.
4. **PC:** check that Sunshine is running (`Get-Service SunshineService`). It starts with Windows, but not again after being
   stopped. If it is off, run `Start-Service SunshineService` as administrator and give it up to a minute.
5. **TV:** turn on Game Mode, open **Moonlight**, pick this PC, then **Desktop**.
6. Press a button on the controller. If the game ignores it, click once on the game on the PC, because the
   browser only passes on the controller when its window is in front.

When finished, leave Moonlight on the TV. Sunshine can stay running or be quit from its icon by the clock.

| Button | In the game |
|---|---|
| Left stick or D-pad | Move |
| ✕ | Pass / tackle |
| ○ | Shoot / dunk |
| □ | Special |
| Options | Pause |

These come from `content/config/controls.json`; if they disagree, that file is right.

## What is set up

| Thing | Detail |
|---|---|
| TV | TCL with Google TV. Shows on the network as "Living Room TV", model "Smart TV Pro", joined by network cable |
| PC | Also joined by cable. Its address is in `.private/`, but the router can change it |
| Graphics | Intel UHD 630, built in. It draws the game and makes the video, so stream at 1080p 60, not 4K |
| Sunshine | `LizardByte.Sunshine` from winget, in `C:\Program Files\Sunshine`. Windows service `SunshineService`, starts with Windows |
| Controller driver | `ViGEm.ViGEmBus` from winget. Needed only when the controller is paired with the TV |
| Controller | PlayStation 4 |
| Sunshine settings | https://localhost:47990. The browser warns that the page is not private; that is expected |
| Login | In `.private/sunshine.md`, which git ignores. Never copy it into this folder |

## Setting it up again

For a new PC, a new TV or after a reset.

1. **PC:** `winget install --id LizardByte.Sunshine --exact --source winget`. The owner clicks **Yes** on the
   Windows approval box. The settings page can take up to a minute to answer.
2. **PC:** open the settings page straight away and set the login. Until then, anyone on the network can set it.
   Save it in `.private/sunshine.md`.
3. **TV:** install **Moonlight** from the Play Store, open it and pick the PC. If it is not listed, add the PC's
   address by hand. The TV shows a PIN.
4. **PC:** type the PIN into the **PIN** page of Sunshine's settings. Once per TV.
5. **TV:** in Moonlight's settings choose 1080p and 60 fps.
6. **Controller:** do the next section.

### Pairing the controller with the TV

1. **PC:** `winget install --id ViGEm.ViGEmBus --exact --source winget`, with the same approval box. Then restart
   the `SunshineService` service (needs administrator), because Sunshine looks for the driver when it starts.
   This cuts the TV picture for a moment.
2. Unplug the controller from the PC. Hold **Share + PS** until the light flashes quickly.
3. **TV:** Settings → Remotes & Accessories → Pair accessory → **Wireless Controller**. The names can differ a little.

A controller remembers one partner. After using it with a PlayStation or another device, pair it again.

## Why this way

- **Not the TV's own browser:** the game's server listens on this PC only, because it writes files into the
  project. Do not open it to the network for this.
- **Not casting a Chrome tab:** the delay is too long to play.
- **Not Steam Link:** it works, but needs all of Steam and an account.
- **An HDMI cable** has the least delay of all, if the PC and TV are ever close enough. Nothing here is needed then.

## Staying safe

- Moonlight shows the whole main monitor, and a paired TV can control the PC. Close anything private first.
- Windows Firewall can stop the TV from connecting. See [troubleshooting.md](troubleshooting.md), and ask the owner
  before changing it. How this home is set up is in `.private/`.
