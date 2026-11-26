# Only Country Me — Chrome Geo-IP Kill Switch & Country Lock Extension

**Only Country Me** is a free, open-source **Chrome VPN Kill Switch & Country IP Lock** extension (Manifest V3) built to protect sensitive accounts (crypto exchanges, banking portals, remote dashboards) from accidental IP changes or VPN drops.

If your public IP address switches to any country other than your selected allowed country (for example, your VPN disconnects or changes servers), **Only Country Me** immediately triggers a **fail-closed Kill Switch** and blocks all Chrome browser traffic until your IP returns to the allowed country.

## Why Use Only Country Me?

- **Prevent Account Bans & Region Flags:** Lock Chrome to a single country IP (e.g., Italy `IT`, Germany `DE`, Netherlands `NL`, or any 2-letter ISO country code).
- **Fail-Closed Kill Switch (`declarativeNetRequest`):** Automatically blocks all browser requests whenever your country mismatches or GeoIP verification fails.
- **WebRTC IP Leak Protection (`chrome.privacy`):** Disables non-proxied UDP WebRTC traffic while protection is active so websites cannot discover your real local/public IP.
- **Free, Keyless GeoIP Lookup:** Uses [Country.is](https://country.is/) as primary lookup and [GeoJS](https://get.geojs.io/) as fallback—no API keys or paid subscriptions required.
- **Self-Exempted Health Checks:** Whitelists only the GeoIP check endpoints so the extension can detect when your VPN reconnects and automatically restore browsing.

## How to Install in Google Chrome

1. Download the latest release or clone this repository:
   ```bash
   git clone https://github.com/mohammadrezakamrani71/only-country-me.git
   ```
2. Open `chrome://extensions/` in Google Chrome.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the `only-country-me` folder.
5. Pin **Only Country Me** to your Chrome toolbar, pick your allowed country, and toggle protection **ON**.

## Limitations & Best Practices

- **Browser-Level Scope:** Protects HTTP/HTTPS traffic inside Chrome; pair it with your VPN's OS-level kill switch for system-wide protection.
- **Background Check Interval:** Chrome Manifest V3 alarms run on a 30-second minimum background interval (with an instant **Check IP Now** button in the popup).

## Contributing

Feedback, bug reports, and pull requests are welcome! Open an issue if you want to suggest new features or improvements.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
