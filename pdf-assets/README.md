# PDF assets for delivery notes / invoices

| File | What it is |
|------|------------|
| `template.pdf` | Delivery-note background template (A4). |
| `invoice-template.pdf` | Regular invoice (חשבונית מס/קבלה) template — includes allocation-number area. |
| `tax-invoice-template.pdf` | Tax invoice template. |
| `NotoSansHebrew-Regular.ttf` | Hebrew font used for text. |
| `NotoSansHebrew-Bold.ttf` | Bold Hebrew font (optional). |

The generators read from this folder by default.
To use a different folder, set `DELIVERY_PDF_ASSETS_DIR` in `.env` to an absolute path.

The shop logo is NOT placed here — it is read at runtime from the `LogoPath`
column in `ClientsList` for the current client (if the file is reachable).
