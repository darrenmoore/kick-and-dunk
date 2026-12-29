# When the TV does not work

Run the first check, then go to the matching problem. All of these are PowerShell and only look, unless they say
otherwise.

```powershell
Get-Service SunshineService                                             # should be Running
Get-NetTCPConnection -State Listen -LocalPort 47984,47989,47990,48010   # should list all four
Get-Content 'C:\Program Files\Sunshine\config\sunshine.log' -Tail 60    # what Sunshine says
```

## Moonlight cannot find the PC

- **Sunshine is not running.** Start "Sunshine" from the Start menu, or start the service as administrator. Wait
  up to a minute: it tests the graphics before it answers.
- **The PC's address changed.** Find it with `Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias Ethernet` and
  add it by hand in Moonlight.
- **The firewall was turned on.** Installing Sunshine left no firewall rule here. With the owner's agreement, run
  `C:\Program Files\Sunshine\scripts\add-firewall-rule.bat` as administrator.

## The controller does nothing

Work out where it is connected first.

- **Paired with the TV:** look for `gamepad` or `ViGEmBus` in Sunshine's log. "No gamepad input is available" means
  the driver is missing, or was installed after Sunshine started. Install it, then restart the service.
- **Plugged into the PC:** no driver is needed. Check that Windows sees it: `Get-PnpDevice -PresentOnly` should list
  a "HID-compliant game controller".
- **Either way:** the game must be the window in front, and the browser does not report a controller until a button
  is pressed.

## It stutters or feels slow

Change one thing at a time, in this order.

1. Turn on the TV's Game Mode.
2. Close other programs on the PC, and other tabs with the game or its tools open.
3. Set Moonlight to 720p. The PC's graphics are doing two jobs at once.
4. Check that both the PC and the TV are on network cables, not Wi-Fi.

## The TV shows the wrong screen

Sunshine sends the main monitor. Move the game's window to it, or change the main monitor in Windows display settings.

## Forgotten login

It is in `.private/sunshine.md`. If that does not work, a new one can be set as administrator, then restart the
service: `& 'C:\Program Files\Sunshine\sunshine.exe' --creds <name> <password>`. Update the file afterwards.
