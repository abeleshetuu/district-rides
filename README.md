# District Rides

**When should a bike-share operator pull bikes for maintenance?**

[Open the original live dashboard](https://district-rides-daily-731.luminouscactus128.chatgpt.site/)

District Rides explores 3,292,679 Capital Bikeshare trips over 731 days in Washington, DC. I wanted an operations manager to be able to test a hunch about demand and inspect the daily records behind each chart.

![District Rides dashboard showing date and weather filters, four metrics and the monthly rental trend](images/dashboard.png)

## A decision the data supports

| Weather | Days observed | Average daily rentals |
| --- | ---: | ---: |
| Clear or partly cloudy | 463 | 4,877 |
| Misty or cloudy | 247 | 4,036 |
| Light rain or snow | 21 | 1,803 |

Daily rentals averaged **63% lower** in light rain or snow than in clear or partly cloudy weather. With only 21 wet days and seasonal variation, I would use forecasts to plan flexible maintenance, then check current demand before removing bikes. Daily systemwide data cannot tell a manager which station to visit.

## Try a comparison

1. Choose **Working days** and **Light rain / snow**. The dashboard should show 16 days and 28,792 rentals.
2. Export the filtered CSV and upload it again. The totals should match.
3. To return to the full dataset after uploading a subset, reload the page. **Reset filters** clears selections within the current dataset.

The date, weather and day-type filters update the charts and totals. Table search narrows the visible rows and export. Monthly trends use the average for included days so a partial month can be compared with a full one.

## Run locally

Use Node.js 20 or later and npm.

```sh
npm ci
npm test
npm run dev
```

Open the local URL shown by Vite. Use `npm run build` and `npm run preview` to test a production build. Uploaded CSVs are processed locally in the browser.

## Project notes

I defined the operations question, dashboard behavior and checks against the original CSV. I used ChatGPT to help build and test the React and Recharts implementation. This portfolio version adds validation and regression tests to the original project. The hosted version may look different.

- [Data functions](src/data.js) handle validation, daily filters, aggregation and CSV export.
- [Interface](src/main.jsx) connects the controls, charts, insights and searchable table.
- [Tests](tests/data.test.js) check the source totals, combined filters, CSV round trips and invalid input.

## Data credit

Hadi Fanaee-T (2013). [Bike Sharing](https://doi.org/10.24432/C5W894). UCI Machine Learning Repository. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The daily dataset is included as [bikeshare.csv](public/bikeshare.csv). Weather labels are simplified for display. The calculations and charts are derived from the daily records.
