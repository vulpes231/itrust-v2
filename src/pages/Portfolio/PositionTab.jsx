import { format } from "date-fns";
import numeral from "numeral";
import React, { useState } from "react";
import { Col, Label, Row } from "reactstrap";
import { FaEllipsisVertical } from "react-icons/fa6";
import ManagePosition from "../ManagePosition";
import { convertCurrency, formatCurrency } from "../../constants";

const PositionTab = ({ position, currency }) => {
  const [showManageTradeModal, setShowManageTradeModal] = useState(false);

  const showButton =
    position?.status !== "closed" &&
    position?.wallet?.name !== "automated investing";

  // Use the position's original currency when available.
  // Otherwise, fall back to the user's original account currency.
  const sourceCurrency = currency;

  const convertAmount = (amount) => {
    return convertCurrency(Number(amount) || 0, sourceCurrency, currency);
  };

  const formatAmount = (amount) => {
    return formatCurrency(convertAmount(amount), currency?.symbol);
  };

  const getProfitLossClass = (amount) => {
    return Number(amount) < 0 ? "text-danger" : "text-success";
  };

  return (
    <div className="border-1 border px-4 py-2 rounded-3">
      <Col className="d-flex align-items-center justify-content-between px-2">
        <div className="d-flex align-items-center gap-2">
          <span className="p-1 bg-light rounded-circle">
            <img
              src={position?.asset?.img}
              alt="Asset"
              style={{ width: "30px" }}
            />
          </span>

          <span className="fs-14 text-secondary fw-medium d-flex flex-column">
            <span>{position?.asset?.name}</span>
            <span>{position?.asset?.symbol}</span>
          </span>
        </div>

        <div>
          <span className="fs-12 text-muted">
            as of {format(new Date(), "dd/MM/yyyy")}
          </span>

          {showButton && (
            <button
              onClick={() => setShowManageTradeModal(true)}
              className="btn bg-transparent"
            >
              <FaEllipsisVertical />
            </button>
          )}

          <div className="position-relative">
            {showManageTradeModal && (
              <ManagePosition
                position={position}
                onClose={() => setShowManageTradeModal(false)}
              />
            )}
          </div>
        </div>
      </Col>

      <hr className="text-muted" />

      <Col className="px-3 d-flex flex-column gap-2">
        <Row className="text-capitalize">
          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15">Order Type</Label>
            <p className="fw-normal fs-12 fs-md-14 text-muted">
              {position?.positionSide}
            </p>
          </Col>

          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15">Quantity</Label>
            <p className="fw-normal fs-12 fs-md-14 text-muted">
              {position?.asset?.type === "crypto"
                ? Number(position?.quantity || 0).toFixed(7)
                : Number(position?.quantity || 0).toFixed(4)}
            </p>
          </Col>

          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15">Cost</Label>
            <p className="fw-normal fs-12 fs-md-14 text-muted">
              {formatAmount(position?.amountInvested)}
            </p>
          </Col>

          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15">Today's Return</Label>
            <p
              className={`fw-normal fs-12 fs-md-14 ${getProfitLossClass(position?.todayReturn)}`}
            >
              {formatAmount(position?.todayReturn)}
            </p>
          </Col>

          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15 text-nowrap">
              Unrealized P&L
            </Label>
            <p
              className={`fw-normal fs-12 fs-md-14 ${getProfitLossClass(position?.return)}`}
            >
              {formatAmount(position?.return)}
            </p>
          </Col>

          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15">Current Value</Label>
            <p className="fw-normal fs-12 fs-md-14 text-muted">
              {formatAmount(position?.currentValue)}
            </p>
          </Col>

          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15">Average Cost</Label>
            <p className="fw-normal fs-12 fs-md-14 text-muted">
              {formatAmount(position?.currentPrice)}
            </p>
          </Col>

          <Col xs={6} sm={4}>
            <Label className="fw-semibold fs-13 fs-md-15">Realized P&L</Label>
            <p
              className={`fw-normal fs-12 fs-md-14 ${
                position?.status === "open"
                  ? "text-success"
                  : getProfitLossClass(position?.return)
              }`}
            >
              {formatAmount(position?.status === "open" ? 0 : position?.return)}
            </p>
          </Col>
        </Row>
      </Col>
    </div>
  );
};

export default PositionTab;
