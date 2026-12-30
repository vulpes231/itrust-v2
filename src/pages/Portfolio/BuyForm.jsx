import React, { useEffect, useMemo, useRef, useState } from "react";

import {
  Col,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  FormFeedback,
  Input,
  Label,
  Row,
  Spinner,
} from "reactstrap";

import {
  convertCurrency,
  formatCurrency,
  getAccessToken,
} from "../../constants";
import { useFormik } from "formik";
import { useMutation, useQuery } from "@tanstack/react-query";
import numeral from "numeral";
import * as Yup from "yup";

import ErrorToast from "../../components/Common/ErrorToast";
import SuccessToast from "../../components/Common/SuccessToast";

import { openPosition, closeShortPosition } from "../../services/user/trade";

import { getUserPositions } from "../../services/user/position";
import { getAssetInfo, searchAsset } from "../../services/asset/asset";

const BuyForm = ({
  tradeType,
  wallets,
  activeTab,
  currency,
  investOptions,
}) => {
  const units = [
    { id: 1, label: "25%", percent: 25 },
    { id: 2, label: "50%", percent: 50 },
    { id: 3, label: "75%", percent: 75 },
    { id: 4, label: "Max", percent: 100 },
  ];

  const [mode, setMode] = useState("openLong");

  const [qty, setQty] = useState(0);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const timeoutRef = useRef(null);
  const tk = getAccessToken();

  const isCloseShort = mode === "closeShort";
  const executionType = tradeType?.id || "market";

  // --------------------------------------------------
  // Wallets
  // --------------------------------------------------

  const availableWallets = useMemo(
    () => wallets?.filter((wallet) => wallet.slug === "brokerage") || [],
    [wallets],
  );

  const defaultWalletId = availableWallets[0]?._id || "";

  // --------------------------------------------------
  // Positions - Close Short
  // --------------------------------------------------

  const { data: positionData, isLoading: positionLoading } = useQuery({
    queryKey: ["positionData"],
    queryFn: getUserPositions,
    enabled: !!tk && isCloseShort,
  });

  const positions = positionData?.positions || [];

  // --------------------------------------------------
  // Asset Search - Open Long
  // --------------------------------------------------

  const { data: assetResults } = useQuery({
    queryKey: ["searchAsset", debouncedQuery],
    queryFn: () => searchAsset({ query: debouncedQuery }),
    enabled: !isCloseShort && debouncedQuery.length > 0,
  });

  const assetTypeOrder = {
    stock: 0,
    etf: 1,
    crypto: 2,
  };

  const sortedAssets = useMemo(() => {
    if (!assetResults?.length) return [];

    return [...assetResults].sort(
      (a, b) => (assetTypeOrder[a.type] ?? 99) - (assetTypeOrder[b.type] ?? 99),
    );
  }, [assetResults]);

  // --------------------------------------------------
  // Formik
  // --------------------------------------------------

  const validation = useFormik({
    enableReinitialize: true,

    initialValues: {
      assetId: "",
      positionId: "",
      walletId: defaultWalletId,
      amount: "",
      orderType: activeTab || "",
      assetType: "",
      entry: "",
      sl: "",
      tp: "",
      leverage: executionType === "leverage" ? "1" : "",
      executionType,
      interval: "",
    },

    validationSchema: Yup.object({
      walletId: Yup.string().required("Please select an account"),

      amount: Yup.number()
        .typeError("Please enter a valid amount")
        .required("Please enter amount")
        .moreThan(0, "Amount must be greater than zero")
        .test(
          "close-amount",
          "Amount cannot exceed the position's current value",
          function (value) {
            if (!isCloseShort || !selectedTrade || !value) {
              return true;
            }

            return positionValue > 0 && value <= positionValue;
          },
        ),

      assetId: !isCloseShort
        ? Yup.string().required("Please select an asset")
        : Yup.string().notRequired(),

      positionId: isCloseShort
        ? Yup.string().required("Please select a short position")
        : Yup.string().notRequired(),

      leverage: Yup.string().when("executionType", {
        is: (value) => value === "leverage" || value === "stoploss",
        then: (schema) => schema.required("Please select leverage"),
        otherwise: (schema) => schema.notRequired(),
      }),

      sl: Yup.string().when("executionType", {
        is: (value) => value === "stoploss" || value === "limit",
        then: (schema) => schema.required("Please enter stop loss"),
        otherwise: (schema) => schema.notRequired(),
      }),

      tp: Yup.string().when("executionType", {
        is: (value) => value === "takeprofit" || value === "limit",
        then: (schema) => schema.required("Please enter take profit"),
        otherwise: (schema) => schema.notRequired(),
      }),

      entry: Yup.string().when("executionType", {
        is: "limit",
        then: (schema) => schema.required("Please enter entry price"),
        otherwise: (schema) => schema.notRequired(),
      }),

      interval: Yup.string().when("executionType", {
        is: "limit",
        then: (schema) => schema.required("Please enter interval"),
        otherwise: (schema) => schema.notRequired(),
      }),
    }),

    onSubmit: (values) => {
      setError("");

      if (isCloseShort) {
        if (!selectedTrade) {
          setError("Please select a short position");
          return;
        }

        mutation.mutate({
          mode: "closeShort",
          payload: {
            positionId: selectedTrade._id,
            amount: Number(values.amount),
          },
        });

        return;
      }

      if (!selectedAsset) {
        setError("Please select an asset");
        return;
      }

      const submitData = {
        assetId: values.assetId,
        walletId: values.walletId,
        amount: Number(values.amount),
        orderType: values.orderType,
        assetType: values.assetType,
        executionType: values.executionType,
        leverage: values.leverage ? Number(values.leverage) : undefined,
        entry: values.entry || undefined,
        sl: values.sl || undefined,
        tp: values.tp || undefined,
        interval: values.interval || undefined,
      };

      mutation.mutate({
        mode: "openLong",
        payload: submitData,
      });
    },
  });

  // --------------------------------------------------
  // Selected Account and Position
  // --------------------------------------------------

  const selectedAcct = availableWallets.find(
    (wallet) => wallet._id === validation.values.walletId,
  );

  const transformedData = useMemo(() => {
    if (!selectedAcct) return [];

    return positions
      .filter((position) => {
        const walletId = position.wallet?.id;

        const isSameWallet = String(walletId) === String(selectedAcct._id);

        const isShort = position.positionSide === "short";

        const isOpen = !position.status || position.status === "open";

        return isSameWallet && isShort && isOpen;
      })
      .map((position) => ({
        ...position,
        assetName: position.asset?.name,
        assetSymbol: position.asset?.symbol,
        currentValue:
          position.performance?.currentValue ?? position.currentValue ?? 0,
      }));
  }, [positions, selectedAcct]);

  const selectedTrade = transformedData.find(
    (position) => position._id === validation.values.positionId,
  );

  // --------------------------------------------------
  // Asset Information for Selected Short Position
  // --------------------------------------------------

  const assetId = selectedTrade?.asset?.assetId?._id;

  const { data: assetInfo } = useQuery({
    queryKey: ["assetInfo", assetId],
    queryFn: () => getAssetInfo({ assetId }),
    enabled: !!assetId && isCloseShort,
  });

  const currentPrice = isCloseShort
    ? Number(
        assetInfo?.priceData?.current ??
          selectedTrade?.performance?.currentPrice ??
          selectedTrade?.currentPrice ??
          0,
      )
    : Number(
        selectedAsset?.priceData?.current ?? selectedAsset?.currentPrice ?? 0,
      );

  const convertedPrice = convertCurrency(
    currentPrice,
    { symbol: "USD", rate: 1 },
    currency,
  );
  // --------------------------------------------------
  // Position Value
  // --------------------------------------------------

  const positionValue = Number(
    selectedTrade?.performance?.currentValue ??
      selectedTrade?.currentValue ??
      0,
  );

  // --------------------------------------------------
  // Mutation
  // --------------------------------------------------

  const mutation = useMutation({
    mutationFn: ({ mode, payload }) => {
      return mode === "closeShort"
        ? closeShortPosition(payload)
        : openPosition(payload);
    },

    onError: (err) => {
      setError(err.message || "Trade request failed");
    },

    onSuccess: (_, variables) => {
      if (variables.mode === "closeShort") {
        setSuccessMessage(
          `Successfully closed short position for ${
            selectedTrade?.assetSymbol || "asset"
          }`,
        );
      } else {
        setSuccessMessage(
          `You just bought ${selectedAsset?.symbol || "asset"}`,
        );
      }

      setTimeout(() => {
        window.location.reload();
      }, 3000);
    },
  });

  // --------------------------------------------------
  // Asset Search Handlers
  // --------------------------------------------------

  const toggleDropdown = () => {
    setIsDropdownOpen((prev) => !prev);
  };

  const handleAssetSearch = (e) => {
    const value = e.target.value;

    setSearchQuery(value);

    if (value.length > 0) {
      setIsDropdownOpen(true);
    } else {
      setIsDropdownOpen(false);
      setSelectedAsset(null);
      validation.setFieldValue("assetId", "");
    }
  };

  const handleAssetSelect = (asset) => {
    setSelectedAsset(asset);
    setSearchQuery(asset.name);
    setIsDropdownOpen(false);

    validation.setFieldValue("assetId", asset._id);
  };

  // --------------------------------------------------
  // Position Selection
  // --------------------------------------------------

  const handlePositionSelect = (e) => {
    validation.setFieldValue("positionId", e.target.value);
    validation.setFieldValue("amount", "");
  };

  // --------------------------------------------------
  // Mode Switching
  // --------------------------------------------------

  const handleModeChange = (nextMode) => {
    if (mutation.isPending) return;

    setMode(nextMode);
    setError("");
    setSuccessMessage("");

    setSelectedAsset(null);
    setSearchQuery("");
    setDebouncedQuery("");
    setIsDropdownOpen(false);
    setQty(0);

    validation.resetForm({
      values: {
        assetId: "",
        positionId: "",
        walletId: validation.values.walletId || defaultWalletId,
        amount: "",
        orderType: activeTab || "",
        assetType: "",
        entry: "",
        sl: "",
        tp: "",
        leverage: executionType === "leverage" ? "1" : "",
        executionType,
        interval: "",
      },
    });

    mutation.reset();
  };

  // --------------------------------------------------
  // Effects
  // --------------------------------------------------

  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [searchQuery]);

  useEffect(() => {
    if (error) {
      const timeout = setTimeout(() => {
        setError("");
        mutation.reset();
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [error]);

  useEffect(() => {
    if (!validation.values.walletId && defaultWalletId) {
      validation.setFieldValue("walletId", defaultWalletId);
    }
  }, [defaultWalletId]);

  useEffect(() => {
    const amount = Number(validation.values.amount || 0);

    if (
      amount > 0 &&
      convertedPrice > 0 &&
      Number.isFinite(amount) &&
      (isCloseShort ? selectedTrade : selectedAsset)
    ) {
      setQty(amount / convertedPrice);
    } else {
      setQty(0);
    }
  }, [
    isCloseShort,
    selectedTrade,
    selectedAsset,
    validation.values.amount,
    convertedPrice,
  ]);

  // --------------------------------------------------
  // Calculations
  // --------------------------------------------------

  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const enteredAmount = Number(validation.values.amount || 0);
  const transactionFee = enteredAmount * 0.0005;

  const normalPower = selectedAcct?.balance?.available || 0;

  const boostedPower = normalPower * (selectedAcct?.maxLeverage || 1);

  const buyPower =
    investOptions && executionType === "leverage" ? boostedPower : normalPower;

  const calculateAmount = (fraction, account) => {
    if (!account) return;

    const availableBalance = account.balance?.available || 0;
    const amountToTrade = (fraction / 100) * availableBalance;

    validation.setFieldValue("amount", amountToTrade);
  };

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="p-3">
      {/* Operation Mode */}

      <Col className="mb-3">
        <Label className="form-label">Buy Operation</Label>

        <div className="d-flex gap-2">
          <button
            type="button"
            className={`btn w-50 ${
              !isCloseShort ? "btn-success" : "btn-outline-success"
            }`}
            onClick={() => handleModeChange("openLong")}
          >
            Open Long
          </button>

          <button
            type="button"
            className={`btn w-50 ${
              isCloseShort ? "btn-success" : "btn-outline-success"
            }`}
            onClick={() => handleModeChange("closeShort")}
          >
            Close Short
          </button>
        </div>

        <small className="text-muted d-block mt-2">
          {isCloseShort
            ? "Buy back part or all of an existing short position."
            : "Open a new long position by buying an asset."}
        </small>
      </Col>

      {/* Account */}

      <Col className="mb-3">
        <Label htmlFor="walletId" className="form-label">
          Account <span className="text-danger">*</span>
        </Label>

        <Input
          id="walletId"
          name="walletId"
          type="select"
          className="form-control text-capitalize"
          onChange={(e) => {
            validation.handleChange(e);

            validation.setFieldValue("positionId", "");
            validation.setFieldValue("amount", "");
          }}
          onBlur={validation.handleBlur}
          value={validation.values.walletId || ""}
          invalid={validation.touched.walletId && !!validation.errors.walletId}
        >
          <option value="">Select Account</option>

          {availableWallets.map((wallet) => (
            <option key={wallet._id} value={wallet._id}>
              {wallet.name
                ? wallet.name.charAt(0).toUpperCase() + wallet.name.slice(1)
                : "Account"}
            </option>
          ))}
        </Input>

        {validation.touched.walletId && validation.errors.walletId && (
          <FormFeedback type="invalid">
            {validation.errors.walletId}
          </FormFeedback>
        )}

        {!isCloseShort && selectedAcct && (
          <div className="mt-2">
            Buy Power: {currency?.sign}
            {numeral(buyPower).format("0,0.00")}
          </div>
        )}

        {isCloseShort && selectedAcct && (
          <div className="mt-2 text-muted">
            Available Balance: {currency?.sign}
            {numeral(normalPower).format("0,0.00")}
          </div>
        )}
      </Col>

      {/* Open Long: Asset Search */}

      {!isCloseShort && (
        <Col>
          <div className="mb-3">
            <Label htmlFor="assetId" className="form-label">
              Asset <span className="text-danger">*</span>
            </Label>

            <Dropdown
              isOpen={isDropdownOpen}
              toggle={toggleDropdown}
              className="w-100"
            >
              <DropdownToggle
                tag="div"
                className="p-0 border-0"
                style={{ cursor: "pointer" }}
              >
                <Input
                  name="assetSearch"
                  type="text"
                  placeholder="Search Assets"
                  onChange={handleAssetSearch}
                  value={searchQuery}
                  autoComplete="off"
                  invalid={
                    validation.touched.assetId && !!validation.errors.assetId
                  }
                />
              </DropdownToggle>

              <DropdownMenu
                className="w-100"
                style={{
                  maxHeight: "200px",
                  overflowY: "auto",
                }}
              >
                {sortedAssets.length > 0 ? (
                  sortedAssets.map((asset) => (
                    <DropdownItem
                      toggle
                      key={asset._id}
                      onClick={() => handleAssetSelect(asset)}
                      className="d-flex justify-content-between align-items-center"
                    >
                      <div>
                        <img
                          src={asset.imageUrl || asset.img}
                          alt=""
                          width="20"
                        />{" "}
                        <strong>{asset.symbol}</strong> - {asset.name}
                      </div>

                      {asset.currentPrice && (
                        <small className="text-muted">
                          {formatCurrency(
                            convertCurrency(
                              asset.currentPrice,
                              { symbol: "USD", rate: 1 },
                              currency,
                            ),
                            currency?.symbol,
                          )}
                        </small>
                      )}
                    </DropdownItem>
                  ))
                ) : debouncedQuery.length > 0 ? (
                  <DropdownItem disabled>
                    No assets found for "{debouncedQuery}"
                  </DropdownItem>
                ) : (
                  <DropdownItem disabled>
                    Start typing to search assets...
                  </DropdownItem>
                )}
              </DropdownMenu>
            </Dropdown>

            {validation.touched.assetId && validation.errors.assetId && (
              <FormFeedback type="invalid" className="d-block">
                {validation.errors.assetId}
              </FormFeedback>
            )}

            {selectedAsset && (
              <Row className="border border-1 px-1 py-3 rounded-1 mt-3 mx-1">
                <Col className="d-flex align-items-start gap-2">
                  <img
                    src={
                      selectedAsset.imageUrl ||
                      selectedAsset.img ||
                      "/default-avatar.png"
                    }
                    alt="asset"
                    width={40}
                    className="rounded-circle bg-light p-1"
                  />

                  <div className="lh-1">
                    <h5 className="fs-15 fw-bold">{selectedAsset.symbol}</h5>

                    <span className="fs-14 text-muted">
                      {selectedAsset.name}
                    </span>
                  </div>
                </Col>

                <Col className="d-flex flex-column align-items-end">
                  <h5 className="fs-15 fw-semibold">
                    {formatCurrency(convertedPrice, currency?.symbol)}
                  </h5>
                </Col>
              </Row>
            )}

            <input
              type="hidden"
              name="assetId"
              value={validation.values.assetId}
              onChange={validation.handleChange}
            />
          </div>
        </Col>
      )}

      {/* Close Short: Existing Short Positions */}

      {isCloseShort && (
        <Col>
          <div className="mb-3">
            <Label htmlFor="positionId" className="form-label">
              Open Short Position <span className="text-danger">*</span>
            </Label>

            <Input
              id="positionId"
              name="positionId"
              type="select"
              onChange={handlePositionSelect}
              onBlur={validation.handleBlur}
              value={validation.values.positionId || ""}
              disabled={!selectedAcct || positionLoading}
              invalid={
                validation.touched.positionId && !!validation.errors.positionId
              }
            >
              <option value="">
                {positionLoading ? "Loading positions..." : "Select Position"}
              </option>

              {transformedData.map((position) => (
                <option key={position._id} value={position._id}>
                  {position.assetName} ({position.assetSymbol})
                </option>
              ))}
            </Input>

            {validation.touched.positionId && validation.errors.positionId && (
              <FormFeedback type="invalid">
                {validation.errors.positionId}
              </FormFeedback>
            )}

            {selectedAcct && !transformedData.length && !positionLoading && (
              <div className="mt-2 text-muted">
                No open short positions found in this account.
              </div>
            )}

            {selectedTrade && (
              <Row className="border border-1 px-1 py-3 rounded-1 mt-3 mx-1">
                <Col className="d-flex align-items-start gap-2">
                  <img
                    src={selectedTrade.asset?.img || "/default-avatar.png"}
                    alt="asset"
                    width={40}
                    className="rounded-circle bg-light p-1"
                    onError={(e) => {
                      e.target.src = "/default-avatar.png";
                    }}
                  />

                  <div className="lh-1">
                    <h5 className="fs-15 fw-bold">
                      {selectedTrade.assetSymbol}
                    </h5>

                    <span className="fs-14 text-muted">
                      {selectedTrade.assetName}
                    </span>
                  </div>
                </Col>

                <Col className="d-flex flex-column align-items-end">
                  <h5 className="fs-15 fw-semibold">
                    {formatter.format(positionValue)}
                  </h5>

                  <small className="text-muted">Current position value</small>
                </Col>
              </Row>
            )}
          </div>
        </Col>
      )}

      {/* Open Long: Execution Options */}

      {!isCloseShort && (
        <>
          {validation.values.executionType === "leverage" && (
            <Col className="mb-3 mt-3">
              <Label htmlFor="leverage" className="form-label">
                Leverage <span className="text-danger">*</span>
              </Label>

              <Input
                name="leverage"
                type="text"
                onChange={validation.handleChange}
                onBlur={validation.handleBlur}
                value={validation.values.leverage || ""}
                invalid={
                  validation.touched.leverage && !!validation.errors.leverage
                }
                autoComplete="off"
              />

              {validation.touched.leverage && validation.errors.leverage && (
                <FormFeedback>{validation.errors.leverage}</FormFeedback>
              )}
            </Col>
          )}

          {validation.values.executionType === "limit" && (
            <>
              <Row>
                <Col xl={12}>
                  <div className="input-group mb-3">
                    <label className="input-group-text">Entry Point</label>

                    <Input
                      name="entry"
                      type="number"
                      placeholder="0.00"
                      onChange={validation.handleChange}
                      onBlur={validation.handleBlur}
                      value={validation.values.entry || ""}
                    />
                  </div>
                </Col>
              </Row>

              <Row>
                <Col xl={12}>
                  <div className="input-group mb-3">
                    <label className="input-group-text">Interval</label>

                    <Input
                      name="interval"
                      type="text"
                      placeholder="e.g. 15m, 1h"
                      onChange={validation.handleChange}
                      onBlur={validation.handleBlur}
                      value={validation.values.interval || ""}
                    />
                  </div>
                </Col>
              </Row>
            </>
          )}

          {(validation.values.executionType === "stoploss" ||
            validation.values.executionType === "limit") && (
            <Row>
              <Col xl={12}>
                <div className="input-group mb-3">
                  <label className="input-group-text">Stop Loss</label>

                  <Input
                    name="sl"
                    type="number"
                    placeholder="0.00"
                    onChange={validation.handleChange}
                    onBlur={validation.handleBlur}
                    value={validation.values.sl || ""}
                  />
                </div>
              </Col>
            </Row>
          )}

          {(validation.values.executionType === "takeprofit" ||
            validation.values.executionType === "limit") && (
            <Row>
              <Col xl={12}>
                <div className="input-group mb-3">
                  <label className="input-group-text">Take Profit</label>

                  <Input
                    name="tp"
                    type="number"
                    placeholder="0.00"
                    onChange={validation.handleChange}
                    onBlur={validation.handleBlur}
                    value={validation.values.tp || ""}
                  />
                </div>
              </Col>
            </Row>
          )}
        </>
      )}

      {/* Amount */}

      <Col className="mb-3 mt-3">
        <Label htmlFor="amount" className="form-label">
          {isCloseShort ? "Amount to Close" : "Amount"}{" "}
          <span className="text-danger">*</span>
        </Label>

        <Input
          id="amount"
          name="amount"
          type="number"
          step="any"
          min="0.01"
          max={isCloseShort ? positionValue : undefined}
          placeholder="0.00"
          onChange={validation.handleChange}
          onBlur={validation.handleBlur}
          value={validation.values.amount || ""}
          invalid={validation.touched.amount && !!validation.errors.amount}
          autoComplete="off"
          disabled={isCloseShort && !selectedTrade}
        />

        {validation.touched.amount && validation.errors.amount && (
          <FormFeedback>{validation.errors.amount}</FormFeedback>
        )}

        {isCloseShort && selectedTrade && (
          <div className="d-flex justify-content-between mt-2">
            <small className="text-muted">Available to close</small>

            <small className="fw-semibold">
              {currency?.sign}
              {numeral(positionValue).format("0,0.00")}
            </small>
          </div>
        )}

        {!isCloseShort && (
          <div className="align-items-center gap-2 d-flex fs-10 mt-2">
            {units.map((unit) => (
              <span
                key={unit.id}
                style={{ cursor: "pointer" }}
                className="bg-light rounded-1 px-3 py-1 w-100 d-flex justify-content-center fs-12 fw-normal text-muted"
                onClick={() => calculateAmount(unit.percent, selectedAcct)}
              >
                {unit.label}
              </span>
            ))}
          </div>
        )}
      </Col>

      {/* Order Summary */}

      <Col>
        <div className="mt-3 p-3">
          <div className="d-flex mb-2">
            <div className="flex-grow-1">
              <p className="mb-0">Quantity</p>
            </div>

            <div className="flex-shrink-0">
              <h6 className="mb-0">{Number(qty || 0).toFixed(6)}</h6>
            </div>
          </div>

          <div className="d-flex mb-2">
            <div className="flex-grow-1">
              <p className="mb-0">Current Price</p>
            </div>

            <div className="flex-shrink-0">
              <h6 className="mb-0">
                {formatCurrency(convertedPrice, currency?.symbol)}
              </h6>
            </div>
          </div>

          <div className="d-flex mb-2">
            <div className="flex-grow-1">
              <p className="mb-0">
                Transaction Fees{" "}
                <span className="text-muted ms-1 fs-11">(0.05%)</span>
              </p>
            </div>

            <div className="flex-shrink-0">
              <h6 className="mb-0">
                {currency?.sign}
                {numeral(transactionFee).format("0,0.00")}
              </h6>
            </div>
          </div>

          <div className="d-flex">
            <div className="flex-grow-1">
              <p className="mb-0">Total</p>
            </div>

            <div className="flex-shrink-0">
              <h6 className="mb-0">
                {currency?.sign}
                {numeral(enteredAmount).format("0,0.00")}
              </h6>
            </div>
          </div>
        </div>

        {/* Submit */}

        <div className="p-3">
          <button
            type="button"
            onClick={() => validation.handleSubmit()}
            className={`btn w-100 ${
              isCloseShort ? "btn-success" : "btn-success"
            } d-flex align-items-center justify-content-center gap-2`}
            disabled={
              mutation.isPending ||
              (isCloseShort && !selectedTrade) ||
              (!isCloseShort && !selectedAsset)
            }
          >
            {mutation.isPending && <Spinner size="sm" />}

            <span>
              {mutation.isPending
                ? "Processing..."
                : isCloseShort
                  ? "Close Short Position"
                  : "Place Buy Order"}
            </span>
          </button>
        </div>
      </Col>

      {/* Notifications */}

      {error && (
        <ErrorToast
          isOpen={!!error}
          onClose={() => setError("")}
          errorMsg={error}
        />
      )}

      {mutation.isSuccess && (
        <SuccessToast
          isOpen={mutation.isSuccess}
          onClose={() => {
            mutation.reset();
            setSuccessMessage("");
          }}
          successMsg={successMessage}
        />
      )}
    </div>
  );
};

export default BuyForm;
