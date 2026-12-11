# Common Paper CSA With SLA

A cloud service agreement with SLA provisions based on [Common Paper's](https://commonpaper.com) standard terms. Includes uptime targets, response times, and support schedules alongside full CSA terms.

## Source

- **URL**: https://commonpaper.com/standards/cloud-service-agreement/2.1
- **Version**: 2.1
- **License**: CC BY 4.0

## Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `company_name` | string | yes | Company name (shown in header) |
| `provider_name` | string | yes | Name of the Provider |
| `customer_name` | string | yes | Name of the Customer |
| `key_terms_effective_date` | string | yes | Effective Date of the Key Terms |
| `cloud_service` | string | yes | Description of the cloud service |
| `custom_start_date` | string | no | Custom start date |
| `subscription_period` | string | yes | Length of access to the service |
| `pilot_modifications_detail` | string | no | Agreed changes that apply only during the Pilot Period. Printed when `pilot_modifications` is true. |
| `pilot_fee_amount` | string | no | Fee for a paid Pilot Period, separate from the subscription fee |
| `pilot_period` | string | no | Length of pilot/trial period |
| `fees` | string | no | Subscription fee amount |
| `fee_unit` | string | no | Fee billing unit |
| `fill_in_value` | string | no | General fill-in value |
| `payment_frequency` | string | no | Payment frequency |
| `payment_terms_days` | string | no | Days to pay after invoice |
| `payment_due_from` | string | no | When payment terms start |
| `non_renewal_notice_days` | string | no | Non-renewal notice days |
| `technical_support` | string | no | Description of support |
| `support_policy_reference` | string | no | Reference to support policy |
| `professional_services_reference` | string | no | SOW or PSA reference |
| `professional_services_description` | string | no | Professional services description |
| `custom_effective_date` | string | no | Custom effective date |
| `governing_law` | string | yes | Governing law |
| `jurisdiction` | string | yes | Jurisdiction |
| `general_cap_amount` | string | no | General liability cap amount |
| `cap_multiplier` | string | no | Liability cap multiplier |
| `increased_cap_amount` | string | no | Increased liability cap amount |
| `greater_of_dollar` | string | no | Greater-of dollar amount |
| `greater_of_multiplier` | string | no | Greater-of multiplier |
| `dpa_reference` | string | no | DPA reference |
| `support_start_time` | string | no | Start time for support |
| `support_end_time` | string | no | End time for support |
| `support_days` | string | no | Days of the week for support |
| `support_timezone` | string | no | Support timezone |
| `target_uptime_percent` | string | no | SLA uptime percentage, without the percent sign |
| `response_time_credit_percent` | string | no | Response time credit as a percentage of the monthly fee, without the percent sign |
| `downtime_notice_value` | string | no | Minimum advance notice for scheduled downtime |
| `target_response_time_value` | string | no | Number of time units for the target response time |
| `uptime_threshold_1_percent` | string | no | Uptime threshold 1 (highest to lowest), without the percent sign |
| `uptime_threshold_2_percent` | string | no | Uptime threshold 2 (highest to lowest), without the percent sign |
| `uptime_threshold_3_percent` | string | no | Uptime threshold 3 (highest to lowest), without the percent sign |
| `uptime_credit_1_percent` | string | no | Uptime credit for tier 1 (highest to lowest uptime), without the percent sign |
| `uptime_credit_2_percent` | string | no | Uptime credit for tier 2 (highest to lowest uptime), without the percent sign |
| `uptime_credit_3_percent` | string | no | Uptime credit for tier 3 (highest to lowest uptime), without the percent sign |
| `uptime_credit_4_percent` | string | no | Uptime credit for tier 4 (highest to lowest uptime), without the percent sign |
| `response_time_unit` | string | no | Response time unit |
| `resolution_time_unit` | string | no | Time unit for the scheduled downtime notice period |


### Signature Block

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `provider_signatory_type` | enum (`entity` / `individual`) | no | Whether the Provider signatory is an entity or individual (default: `entity`) |
| `provider_signatory_name` | string | no | Full legal name of the Provider's signatory |
| `provider_signatory_title` | string | no | Title/role of the Provider's signatory (entity only) |
| `provider_signatory_company` | string | no | Company name for the Provider signatory (entity only) |
| `provider_signatory_email` | string | no | Notice email address for the Provider |
| `customer_signatory_type` | enum (`entity` / `individual`) | no | Whether the Customer signatory is an entity or individual (default: `entity`) |
| `customer_signatory_name` | string | no | Full legal name of the Customer's signatory |
| `customer_signatory_title` | string | no | Title/role of the Customer's signatory (entity only) |
| `customer_signatory_company` | string | no | Company name for the Customer signatory (entity only) |
| `customer_signatory_email` | string | no | Notice email address for the Customer |

> **Note:** `*_title` and `*_company` are only rendered when the corresponding `*_type` is `entity` (default). When set to `individual`, those cells are left blank even if values are provided.

## Attribution

Based on the Common Paper CSA With SLA, available at https://commonpaper.com.
Licensed under CC BY 4.0. Copyright Common Paper, Inc.
