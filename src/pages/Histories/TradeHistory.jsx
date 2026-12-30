import React, { useEffect, useMemo, useState } from "react";
import { Card, CardBody, CardHeader, Col, Input, Row } from "reactstrap";
import TableContainer from "../../components/Common/TableContainer";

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
} from "../Market/OrderCol";

import { format } from "date-fns";
import numeral from "numeral";
import MobileTrade from "./MobileTrade";
import ManageTrade from "../ManageTrade";
import { FaEllipsisVertical } from "react-icons/fa6";

const TradeHistory = ({ trades }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [showManageTradeModal, setShowManageTradeModal] = useState(false);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const transformedData = useMemo(() => {
    if (!trades) return [];

    return trades.map((trade) => ({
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
      amount: numeral(Number(trade?.execution?.amount || 0)).format("$0,0.00"),
      quantity: parseFloat(trade?.execution?.quantity).toFixed(4),
      currentValue: trade?.performance?.currentValue,
      unrealizedProfit:
        numeral(trade.performance?.totalReturn).format("$0,0.00") || 0,
      realizedProfit:
        trade.status === "open"
          ? numeral(0).format("$0,0.00")
          : trade.performance?.totalReturn,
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
  }, [trades]);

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
          return <Amount {...cell} />;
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
          return <CurrentValue {...cell} />;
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
              percent={cell.row.original.percentChange}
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

  // console.log(trades);

  return (
    <React.Fragment>
      <Card className="mt-4">
        <CardHeader>
          <Row className="align-items-center">
            <Col xs={3}>
              <h4 className="card-title mb-0 flex-grow-1 text-nowrap">
                Order History
              </h4>
            </Col>
          </Row>
        </CardHeader>

        <CardBody>
          <div className="d-none d-md-flex flex-md-column">
            <TableContainer
              columns={columns}
              data={transformedData.length > 0 ? transformedData : []}
              isGlobalFilter={false}
              isAddUserList={false}
              customPageSize={transformedData.length}
              className="custom-header-css"
              divClass="table-responsive table-card mb-3"
              tableClass="align-middle table-nowrap"
              theadClass="table-light text-muted"
              // isLoading={getAssetsLoading}
              // pagination={pagination}
              // onPageChange={handlePageChange}
            />
          </div>

          <div className="d-flex d-md-none " style={{ marginBottom: "50px" }}>
            <MobileTrade trades={transformedData} />
          </div>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

export default TradeHistory;
