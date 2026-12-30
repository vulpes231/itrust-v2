import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardBody, CardHeader, Col, Input, Row } from "reactstrap";
import TableContainer from "../../components/Common/TableContainer";
import {
  convertCurrency,
  formatCurrency,
  formatMarketCap,
  getAccessToken,
} from "../../constants";
import { useQuery } from "@tanstack/react-query";
import { getUserTrades } from "../../services/user/trade";
import {
  Account,
  Amount,
  AssetName,
  CurrentValue,
  Date,
  Quantity,
  RealizedPL,
  Status,
  Type,
  UnrealizedPL,
} from "./OrderCol";
import { FaEllipsisVertical } from "react-icons/fa6";

import { format } from "date-fns";
import numeral from "numeral";
import ManageTrade from "../ManageTrade";
import MobileTrades from "./MobileTrades";

const OrderHistory = ({ currency }) => {
  const tk = getAccessToken();
  const [currentPage, setCurrentPage] = useState(1);
  const [showFilter, setShowFilter] = useState(true);
  const [filter, setFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeOrderTab, setActiveOrderTab] = useState("trades");
  const [showManageTradeModal, setShowManageTradeModal] = useState(false);

  const { data: trades } = useQuery({
    queryKey: ["recentTrades"],
    queryFn: () => getUserTrades({ sortBy: "createdAt" }),
    enabled: !!tk,
  });

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const filteredTrades = useMemo(() => {
    if (!trades) return [];

    return trades.filter((trade) => {
      const accountMatches = filter === "all" || trade.wallet.name === filter;

      const statusMatches =
        statusFilter === "all" || trade.status === statusFilter;

      return accountMatches && statusMatches;
    });
  }, [trades, filter, statusFilter]);

  const transformedData = useMemo(() => {
    if (!filteredTrades) return [];

    return filteredTrades.map((trade) => ({
      ...trade,
      date: format(trade?.createdAt, "MMM dd, yyyy"),
      type: trade?.orderType,
      name:
        `${
          trade?.asset?.name.length > 15
            ? `${trade?.asset?.name.slice(0, 15)}...`
            : `${trade?.asset?.name}`
        }` || "Unknown",
      img: trade?.asset?.img || "/default-coin.png",
      account: trade?.wallet?.name || "/default-coin.png",
      amount: trade?.execution?.amount,
      quantity: parseFloat(trade?.execution?.quantity).toFixed(4),
      currentValue: trade?.performance?.currentValue,
      unrealizedProfit: 0,
      executionType: trade.executionType,
      realizedProfit: trade.performance?.totalReturn || 0,
      symbol: trade?.asset?.symbol,
      percentChange: trade.performance?.totalReturnPercent?.toFixed(2) || 0,
      unrealizedPercentChange: parseFloat(0).toFixed(2),
      percentageClass:
        (trade.performance?.totalReturnPercent || 0) > 0 ? "success" : "danger",
      icon:
        (trade.performance?.totalReturnPercent || 0) > 0
          ? "ri-arrow-up-line"
          : "ri-arrow-down-line",
    }));
  }, [filteredTrades]);

  // console.log(transformedData);

  const columns = useMemo(
    () => [
      {
        header: "Date",
        accessorKey: "date",
        enableColumnFilter: false,
        cell: (cell) => {
          return <Date {...cell} />;
        },
      },
      {
        header: "Type",
        accessorKey: "type",
        enableColumnFilter: false,
        cell: (cell) => {
          return <Type {...cell} />;
        },
      },
      {
        header: "Asset",
        accessorKey: "name",
        enableColumnFilter: false,
        cell: (cell) => {
          return (
            <AssetName
              name={cell.getValue()}
              symbol={cell.row.original.symbol}
              image={cell.row.original.img}
            />
          );
        },
      },
      {
        header: "Account",
        accessorKey: "account",
        enableColumnFilter: false,
        cell: (cell) => {
          return <Account {...cell} />;
        },
      },
      {
        header: "Amount",
        accessorKey: "amount",
        enableColumnFilter: false,
        cell: (cell) => {
          const value = Number(cell.getValue()) || 0;

          const converted = convertCurrency(value, currency, currency);

          return <span>{formatCurrency(converted, currency?.symbol)}</span>;
        },
      },
      {
        header: "Quantity",
        accessorKey: "quantity",
        enableColumnFilter: false,
        cell: (cell) => {
          return <Quantity {...cell} />;
        },
      },
      {
        header: "Current Value",
        accessorKey: "currentValue",
        enableColumnFilter: false,
        cell: (cell) => {
          const value = Number(cell.getValue()) || 0;

          const converted = convertCurrency(value, currency, currency);

          return <span>{formatCurrency(converted, currency?.symbol)}</span>;
        },
      },

      {
        header: "Leverage",
        accessorKey: "execution.leverage",
        enableColumnFilter: false,
        cell: (cell) => {
          const trade = cell.row.original;

          return (
            <span>
              {trade.executionType === "leverage"
                ? `${trade.execution?.leverage || 1}x`
                : "-"}
            </span>
          );
        },
      },
      {
        header: "Unrealized P&L",
        accessorKey: "unrealizedProfit",
        enableColumnFilter: false,
        cell: (cell) => {
          return (
            <UnrealizedPL
              value={cell.getValue()}
              percent={cell.row.original.unrealizedPercentChange}
              currency={currency}
            />
          );
        },
      },
      {
        header: "Realized P&L",
        accessorKey: "realizedProfit",
        enableColumnFilter: false,
        cell: (cell) => {
          return (
            <RealizedPL
              value={cell.getValue()}
              percent={cell.row.original.percentChange}
              cell={cell}
              currency={currency}
            />
          );
        },
      },
      {
        header: "Status",
        accessorKey: "status",
        enableColumnFilter: false,
        cell: (cell) => {
          return <Status {...cell} />;
        },
      },
      {
        header: "",
        accessorKey: "_id",
        enableColumnFilter: false,

        cell: (cell) => {
          const trade = cell.row.original;
          const id = String(cell.row.original._id);
          const isOpen = String(showManageTradeModal) === id;

          const currentData = cell.row.original;

          // console.log(currentData);

          const showButton =
            currentData?.status !== "closed" &&
            currentData?.wallet?.slug !== "auto";

          return (
            <div
              className={` ${showButton ? "position-relative d-block" : "d-none"}`}
            >
              <button
                type="button"
                className="bg-transparent border-0"
                onClick={() =>
                  setShowManageTradeModal((prev) =>
                    String(prev) === id ? null : id,
                  )
                }
              >
                <FaEllipsisVertical />
              </button>

              {isOpen && (
                <ManageTrade
                  onClose={() => setShowManageTradeModal(null)}
                  trade={trade}
                />
              )}
            </div>
          );
        },
      },
    ],
    [showManageTradeModal],
  );

  // console.log(filter, statusFilter, transformedData);

  return (
    <React.Fragment>
      <Card className="mb-4">
        <CardHeader>
          <div className="align-items-center">
            <div className="mb-3">
              <h4 className="card-title mb-0 flex-grow-1">Order History</h4>
            </div>
            <div className="">
              <div className="flex-shrink-0 d-flex align-items-center gap-2 ">
                <Input type="text" placeholder="Search for orders" />
                <button
                  type="button"
                  onClick={() => setShowFilter(!showFilter)}
                  className="btn btn-secondary"
                >
                  Filter
                </button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardBody>
          {showFilter && (
            <Col className="d-flex flex-column flex-md-row align-items-md-center justify-content-md-between gap-3 gap-md-0">
              <div className="d-flex flex-column flex-md-row align-items-md-center gap-2 w-full">
                <span style={{ whiteSpace: "nowrap" }}>Sort by:</span>
                <Input
                  type="select"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  name={"filter"}
                  style={{ minWidth: "190px", width: "auto" }}
                >
                  <option value="all">All Account</option>
                  <option value="individual brokerage">
                    Individual Brokerage
                  </option>
                  <option value="automated investing">
                    Automated Investing
                  </option>
                </Input>
                <Input
                  type="select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  name={"statusFilter"}
                >
                  <option value="all">All Status</option>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </Input>
              </div>
              <div className="d-flex gap-2">
                <button
                  onClick={() => setActiveOrderTab("trades")}
                  className={`btn text-capitalize ${
                    activeOrderTab === "trades"
                      ? "btn-secondary"
                      : "bg-secondary-subtle text-secondary"
                  }`}
                >
                  trade orders
                </button>
                <button
                  onClick={() => setActiveOrderTab("dividends")}
                  className={`btn text-capitalize ${
                    activeOrderTab === "dividends"
                      ? "btn-secondary"
                      : "bg-secondary-subtle text-secondary"
                  }`}
                >
                  dividends
                </button>
              </div>
            </Col>
          )}
        </CardBody>

        <CardBody>
          <div className="d-none d-md-flex flex-md-column">
            <TableContainer
              columns={columns}
              data={transformedData}
              isGlobalFilter={false}
              isAddUserList={false}
              customPageSize={10}
              className="custom-header-css"
              divClass="table-responsive table-card mb-3"
              tableClass="align-middle table-nowrap"
              theadClass="table-light text-muted"
              // isLoading={getAssetsLoading}
              // pagination={pagination}
              // onPageChange={handlePageChange}
            />
          </div>
          <div className="d-flex d-md-none">
            <MobileTrades trades={transformedData} />
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

export default OrderHistory;
