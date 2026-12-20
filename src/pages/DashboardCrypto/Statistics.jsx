import React, { useEffect } from "react";
import { Card, CardBody, CardHeader, Col } from "reactstrap";
import ReactApexChart from "react-apexcharts";
import { useQuery } from "@tanstack/react-query";

import getChartColorsArray from "../../components/Common/ChartsDynamicColor";
import TopStats from "./TopStats";
import BottomStats from "./BottomStats";
import { getDashboardChartData } from "../../services/user/chart";

const Statistics = ({
  dataColors,
  analytics,
  walletData,
  currentNetWorth = 0,
  currency,
}) => {
  const [range, setRange] = React.useState("ALL");
  const portfolioStatisticsColors = getChartColorsArray(dataColors);

  const { data: chartData } = useQuery({
    queryFn: () => getDashboardChartData({ timeframe: range.toLowerCase() }),
    queryKey: ["chart", range],
  });

  // console.table(
  //   chartData?.map((item) => ({
  //     date: new Date(item.x).toLocaleString(),
  //     value: item.y,
  //     reason: item.reason,
  //   })),
  // );

  const getTickAmount = (range) => {
    switch (range) {
      case "1D":
        return 24;
      case "1W":
        return 8;
      case "1M":
        return 15;
      case "1Y":
        return 12;
      case "ALL":
        return 12;
      default:
        return undefined;
    }
  };

  const getRangeStart = (range) => {
    const now = new Date();
    const date = new Date(now);

    switch (range) {
      case "1H":
        date.setHours(date.getHours() - 1);
        break;

      case "1D":
        date.setDate(date.getDate() - 1);
        break;

      case "1W":
        date.setDate(date.getDate() - 7);
        break;

      case "1M":
        date.setMonth(date.getMonth() - 1);
        break;

      case "1Y":
        date.setFullYear(date.getFullYear() - 1);
        break;

      case "ALL":
        return null;
      default:
        return null;
    }

    return date;
  };

  const { filteredData, yAxisMin, yAxisMax } = React.useMemo(() => {
    const rangeStart = getRangeStart(range);
    const nowTime = Date.now();

    const currentBalance = Math.max(0, Number(currentNetWorth) || 0);

    let data = (chartData || [])
      .map((item) => ({
        x: new Date(item.x).getTime(),
        y: Number(item.y),
        reason: item.reason,
      }))
      .filter(
        (item) =>
          Number.isFinite(item.x) &&
          Number.isFinite(item.y) &&
          item.y >= 0 &&
          item.x <= nowTime &&
          (!rangeStart || item.x >= rangeStart.getTime()),
      )
      .sort((a, b) => a.x - b.x);

    // Remove duplicate timestamps.
    const uniqueData = Array.from(
      new Map(data.map((item) => [item.x, item])).values(),
    );

    // Add the actual current net worth as the final point.
    const lastPoint = uniqueData[uniqueData.length - 1];

    if (lastPoint && lastPoint.x === nowTime) {
      lastPoint.y = currentBalance;
      lastPoint.reason = "current";
    } else {
      uniqueData.push({
        x: nowTime,
        y: currentBalance,
        reason: "current",
      });
    }

    const values = uniqueData.map((item) => item.y);

    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);

    const span = maxValue - minValue;

    // Give the chart some breathing room.
    const padding = Math.max(span * 0.12, maxValue * 0.02, 10);

    const rawMin = Math.max(0, minValue - padding);
    const rawMax = maxValue + padding;

    // Calculate a readable axis interval.
    const getNiceStep = (value) => {
      const roughStep = value / 4;
      const magnitude = Math.pow(
        10,
        Math.floor(Math.log10(Math.max(roughStep, 1))),
      );

      const normalized = roughStep / magnitude;

      const nice =
        normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;

      return nice * magnitude;
    };

    const step = getNiceStep(rawMax - rawMin);

    const finalMin = Math.max(0, Math.floor(rawMin / step) * step);

    const finalMax = Math.ceil(rawMax / step) * step;

    return {
      filteredData: uniqueData,
      yAxisMin: finalMin,
      yAxisMax: Math.max(finalMax, currentBalance),
    };
  }, [chartData, range, currentNetWorth]);

  const series = React.useMemo(
    () => [
      {
        name: "Portfolio Balance",
        data: filteredData.map((item) => ({
          x: item.x,
          y: item.y,
        })),
        color: "#5162be",
      },
    ],
    [filteredData],
  );

  const options = React.useMemo(
    () => ({
      chart: {
        id: "portfolio-chart",
        type: "area",
        height: 350,
        zoom: {
          enabled: true,
          type: "xy",
          autoScaleYaxis: true,
        },
        toolbar: {
          show: true,
          // tools: { zoom: true, zoomin: true, zoomout: true, reset: true },
        },
      },
      responsive: [
        {
          breakpoint: 480,
          options: {
            xaxis: {
              tickAmount:
                range === "1D"
                  ? 6
                  : range === "1W"
                    ? 5
                    : range === "1M"
                      ? 6
                      : range === "1Y"
                        ? 6
                        : 6,

              labels: {
                rotate: 0,
                rotateAlways: false,
                hideOverlappingLabels: true,
                trim: true,
                style: {
                  fontSize: "10px",
                },
              },
            },
          },
        },
      ],
      colors: portfolioStatisticsColors,
      dataLabels: { enabled: false },
      fill: {
        type: "gradient",
        gradient: {
          shadeIntensity: 1,
          opacityFrom: 0.5,
          opacityTo: 0.1,
          stops: [0, 90, 100],
        },
        colors: ["#5162be"],
      },

      markers: {
        size: 0,
        hover: {
          size: 5,
        },
      },

      stroke: {
        curve: "smooth",
        width: 2,
        lineCap: "round",
        colors: ["#5162be"],
      },

      grid: {
        show: true,
        borderColor: "#e9ecef",
        strokeDashArray: 0,
        xaxis: {
          lines: {
            show: false,
          },
        },
        yaxis: {
          lines: {
            show: true,
          },
        },
      },
      // markers: {
      //   size: 0,
      //   hover: { size: 6 },
      // },

      xaxis: {
        type: "datetime",
        min: getRangeStart(range)?.getTime(),
        max: Date.now(),

        tickAmount: getTickAmount(range),

        labels: {
          datetimeUTC: false,
          show: true,
          rotate: -45,
          rotateAlways: true, // important
          trim: false,
          style: {
            colors: "#a3a3a3",
            fontSize: "12px",
          },
          minHeight: 50,
          maxHeight: 80,
          hideOverlappingLabels: false,
          showDuplicates: false,

          formatter: (value, timestamp) => {
            const d = new Date(timestamp || value);

            switch (range) {
              case "1D":
                return d
                  .toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: false,
                  })
                  .replace(":00", "");

              case "1W":
                return d.toLocaleDateString([], {
                  day: "numeric",
                  month: "short",
                  // year: "2-digit",
                });
              case "1M":
                return d.toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                });

              case "1Y":
              case "ALL":
                return d.toLocaleDateString([], {
                  month: "short",

                  year: range === "ALL" ? "numeric" : "2-digit",
                });

              default:
                return d.toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                });
            }
          },
        },
        axisBorder: { show: true },
        axisTicks: { show: true },
      },
      yaxis: {
        min: yAxisMin,
        max: yAxisMax,
        tickAmount: 4,
        forceNiceScale: false,
        decimalsInFloat: 2,

        labels: {
          formatter: (value) => {
            if (value >= 1000000) {
              return `$${(value / 1000000).toFixed(1)}M`;
            }

            if (value >= 1000) {
              return `$${(value / 1000).toFixed(1)}K`;
            }

            return `$${value.toLocaleString("en-US", {
              maximumFractionDigits: 2,
            })}`;
          },

          style: {
            fontSize: "12px",
          },
        },
      },

      tooltip: {
        x: {
          formatter: (val) =>
            new Date(val).toLocaleString([], {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }),
        },
        y: {
          formatter: (val) => `$${Number(val).toLocaleString()}`,
        },
      },

      noData: {
        text: "No portfolio history in this period",
      },
    }),
    [range, portfolioStatisticsColors, yAxisMin, yAxisMax],
  );

  return (
    <React.Fragment>
      <Col>
        <Card>
          <TopStats
            walletAnalytics={analytics}
            networth={currentNetWorth}
            currency={currency}
          />
          <CardHeader>
            <div className="d-flex flex-column gap-2 gap-md-0 flex-md-row align-items-md-center">
              <div className="flex-grow-1">
                <h5 className="card-title mb-0">Statistics</h5>
              </div>
              <div className="toolbar d-flex align-items-start justify-content-md-center flex-wrap gap-2">
                {["1D", "1W", "1M", "1Y", "ALL"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`${
                      range === r ? "btn-primary" : "btn-soft-primary"
                    } btn timeline-btn btn-sm`}
                    onClick={() => setRange(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardBody>
            <div className="apex-charts" dir="ltr">
              <ReactApexChart
                key={range}
                options={options}
                series={series}
                type="area"
                height="320"
                className="apex-charts"
              />
            </div>
          </CardBody>
          <BottomStats walletAnalytics={analytics} walletData={walletData} />
        </Card>
      </Col>
    </React.Fragment>
  );
};

export default Statistics;
