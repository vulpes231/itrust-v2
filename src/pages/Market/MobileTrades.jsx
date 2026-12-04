import React, { useState } from "react";
import { Card, CardBody, CardHeader, Col } from "reactstrap";

import { format } from "date-fns";
import { GoArrowRight } from "react-icons/go";
import numeral from "numeral";
import {
  FaArrowTrendDown,
  FaArrowTrendUp,
  FaEllipsisVertical,
} from "react-icons/fa6";
import CurrencySign from "../CurrencySign";
import ManageMobileTrade from "../ManageMobileTrade";

const MobileTrades = ({ trades }) => {
  const [showTradeMenu, setShowTradeMenu] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const tradesPerPage = 8;
  const totalTrades = trades?.length || 0;
  const totalPages = Math.ceil(totalTrades / tradesPerPage);

  const startIndex = (currentPage - 1) * tradesPerPage;
  const filteredTrades =
    trades?.slice(startIndex, startIndex + tradesPerPage) || [];

  const handlePageChange = (page) => {
    setCurrentPage(page);
    setShowTradeMenu("");
  };

  const getPageNumbers = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    if (currentPage <= 3) {
      return [1, 2, 3, "...", totalPages];
    }

    if (currentPage >= totalPages - 2) {
      return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    }

    return [
      1,
      "...",
      currentPage - 1,
      currentPage,
      currentPage + 1,
      "...",
      totalPages,
    ];
  };

  return (
    <React.Fragment>
      <Col>
        <div>
          <div className=" align-items-center d-flex">
            <h4 className="card-title mb-4 flex-grow-1">Recent Orders</h4>
          </div>

          <div className="">
            {filteredTrades.length > 0 ? (
              filteredTrades.map((trade) => {
                const totalReturn =
                  Number(trade?.performance?.totalReturn) || 0;

                const safeValue =
                  Math.abs(totalReturn) < 0.005 ? 0 : totalReturn;

                const displayTradeMenu = trade.status === "open";

                return (
                  <div
                    key={trade._id}
                    className="d-flex align-items-start mb-3"
                  >
                    <div
                      className={`${
                        trade.orderType === "buy"
                          ? "bg-success-subtle text-success"
                          : trade.orderType === "sell"
                            ? "bg-danger-subtle text-danger"
                            : null
                      } rounded-circle d-flex align-items-center justify-content-center`}
                      style={{ width: "30px", height: "30px" }}
                    >
                      {trade.orderType === "buy" ? (
                        <FaArrowTrendUp />
                      ) : trade.orderType === "sell" ? (
                        <FaArrowTrendDown />
                      ) : null}
                    </div>

                    <div className="flex-grow-1 ms-3">
                      <h6 className="fs-15 mb-1 d-flex align-items-center gap-2">
                        <span>
                          {trade.orderType === "buy"
                            ? "Buy"
                            : trade.orderType === "sell"
                              ? "Sell"
                              : null}
                        </span>

                        <span
                          className={`fs-10 px-2 py-1 rounded-1 text-capitalize d-flex align-items-center gap-1 ${
                            trade.status === "open"
                              ? "bg-success text-light"
                              : trade.status === "closed"
                                ? "bg-danger text-light"
                                : ""
                          }`}
                        >
                          {trade.status}
                        </span>
                      </h6>

                      <p className="fs-13 mb-0 d-flex align-items-center gap-2 text-muted">
                        <span
                          style={{
                            whiteSpace: "nowrap",
                            fontSize: window.innerWidth > 562 ? "16px" : "13px",
                          }}
                          className="fw-normal"
                        >
                          {trade.asset.symbol}
                        </span>

                        <span>
                          <GoArrowRight />
                        </span>

                        <span
                          style={{
                            whiteSpace: "nowrap",
                            fontSize: window.innerWidth > 562 ? "16px" : "13px",
                          }}
                          className="fw-normal text-capitalize"
                        >
                          {trade.wallet.slug}
                        </span>
                      </p>

                      <span className="text-muted fs-11">
                        {trade.createdAt
                          ? format(trade.createdAt, "MMM dd, yyyy")
                          : null}
                      </span>
                    </div>

                    <div className="d-flex align-items-start gap-2">
                      <div className="d-flex flex-column align-items-end">
                        <div
                          className={`fs-15 fw-medium mb-0 d-flex align-items-center  `}
                        >
                          <CurrencySign />
                          {trade.execution.amount
                            ? numeral(trade.execution.amount).format("0,0.00")
                            : numeral(0).format("0,0.00")}
                        </div>
                        <div
                          className={`${
                            safeValue < 0 ? "text-danger" : "text-success"
                          } d-flex align-items-center`}
                        >
                          {safeValue < 0 ? "-" : ""}
                          <CurrencySign />
                          {numeral(Math.abs(safeValue)).format("0,0.00")}
                        </div>
                      </div>
                      <div style={{ width: "30px" }}>
                        {displayTradeMenu && (
                          <div className="position-relative">
                            <button
                              onClick={() => setShowTradeMenu(trade._id)}
                              // style={{ border: "none" }}
                              type="button"
                              className="bg-transparent border-0"
                            >
                              {" "}
                              <FaEllipsisVertical />
                            </button>
                            {showTradeMenu === trade._id && (
                              <ManageMobileTrade
                                trade={trade}
                                onClose={() => setShowTradeMenu("")}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div>No records found.</div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="d-flex justify-content-center align-items-center gap-2 mt-3 pt-3 border-top">
                <button
                  type="button"
                  className="btn btn-sm btn-light flex-shrink-0"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  Previous
                </button>

                <div className="d-flex align-items-center justify-content-center gap-1 flex-grow-1">
                  {getPageNumbers().map((page, index) =>
                    page === "..." ? (
                      <span key={`ellipsis-${index}`} className="px-1">
                        ...
                      </span>
                    ) : (
                      <button
                        key={page}
                        type="button"
                        className={`btn btn-sm px-2 ${
                          currentPage === page ? "btn-primary" : "btn-light"
                        }`}
                        onClick={() => handlePageChange(page)}
                      >
                        {page}
                      </button>
                    ),
                  )}
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-light flex-shrink-0"
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  Next
                </button>
              </div>
            )}

            {totalTrades > 0 && (
              <div className="text-muted fs-12 text-center mt-2">
                Showing {startIndex + 1}–
                {Math.min(startIndex + tradesPerPage, totalTrades)} of{" "}
                {totalTrades} orders
              </div>
            )}
          </div>
        </div>
      </Col>
    </React.Fragment>
  );
};

export default MobileTrades;
