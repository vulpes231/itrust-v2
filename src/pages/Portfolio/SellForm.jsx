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

import { formatCurrency, getAccessToken } from "../../constants";
import { useFormik } from "formik";
import { useMutation, useQuery } from "@tanstack/react-query";
import numeral from "numeral";
import * as Yup from "yup";

import ErrorToast from "../../components/Common/ErrorToast";
import SuccessToast from "../../components/Common/SuccessToast";

import { closePosition, openShortPosition } from "../../services/user/trade";

import { getUserPositions } from "../../services/user/position";
import { getAssetInfo, searchAsset } from "../../services/asset/asset";

const SellForm = ({
  tradeType,
  wallets,
  activeTab,
  currency,
  investOptions,
}) => {
  const [sellMode, setSellMode] = useState("closeLong");

  const [qty, setQty] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const [selectedAsset, setSelectedAsset] = useState(null);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const timeoutRef = useRef(null);
  const tk = getAccessToken();

  const isOpenShort = sellMode === "openShort";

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
  // Positions - Close Long
  // --------------------------------------------------

  const { data: positionData, isLoading: positionLoading } = useQuery({
    queryKey: ["positionData"],
    queryFn: getUserPositions,
    enabled: !!tk && !isOpenShort,
  });

  const positions = positionData?.positions || [];

  // --------------------------------------------------
  // Asset search - Open Short
  // --------------------------------------------------

  const { data: assetResults } = useQuery({
    queryKey: ["searchAsset", debouncedQuery],
    queryFn: () => searchAsset({ query: debouncedQuery }),
    enabled: isOpenShort && debouncedQuery.length > 0,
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
      leverage: executionType === "leverage" ? "1" : "",
      executionType,
      entry: "",
      sl: "",
      tp: "",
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
            if (isOpenShort || !selectedTrade || !value) return true;

            const maxValue = Number(
              selectedTrade.performance?.currentValue ??
                selectedTrade.currentValue ??
                0,
            );

            return maxValue > 0 && value <= maxValue;
          },
        ),

      assetId: isOpenShort
        ? Yup.string().required("Please select an asset")
        : Yup.string().notRequired(),

      positionId: !isOpenShort
        ? Yup.string().required("Please select a position")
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

      if (isOpenShort) {
        if (!selectedAsset) {
          setError("Please select an asset");
          return;
        }

        // Payload matches openShortAsset on the backend.
        const submitData = {
          assetId: values.assetId,
          walletId: values.walletId,
          amount: Number(values.amount),
          executionType: values.executionType,
          leverage: values.leverage ? Number(values.leverage) : undefined,
          entry: values.entry || undefined,
          sl: values.sl || undefined,
          tp: values.tp || undefined,
          interval: values.interval || undefined,
        };

        mutation.mutate({
          mode: "openShort",
          payload: submitData,
        });

        return;
      }

      if (!selectedTrade) {
        setError("Please select a position");
        return;
      }

      // Backend expects a monetary close amount, not a percentage.
      const submitData = {
        positionId: selectedTrade._id,
        amount: Number(values.amount),
      };

      mutation.mutate({
        mode: "closeLong",
        payload: submitData,
      });
    },
  });

  // --------------------------------------------------
  // Selected account and position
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

        const isLong = (position.positionSide || "long") === "long";
        const isOpen = !position.status || position.status === "open";

        return isSameWallet && isLong && isOpen;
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
  // Asset information
  // --------------------------------------------------

  const assetId = selectedTrade?.asset?.assetId?._id;

  const { data: assetInfo } = useQuery({
    queryKey: ["assetInfo", assetId],
    queryFn: () => getAssetInfo({ assetId }),
    enabled: !!assetId && !isOpenShort,
  });

  const currentPrice = isOpenShort
    ? Number(
        selectedAsset?.priceData?.current ?? selectedAsset?.currentPrice ?? 0,
      )
    : Number(
        assetInfo?.priceData?.current ??
          selectedTrade?.performance?.currentPrice ??
          selectedTrade?.currentPrice ??
          0,
      );

  // --------------------------------------------------
  // Mutation
  // --------------------------------------------------

  const mutation = useMutation({
    mutationFn: ({ mode, payload }) => {
      return mode === "openShort"
        ? openShortPosition(payload)
        : closePosition(payload);
    },

    onError: (err) => {
      setError(err.message || "Trade request failed");
    },

    onSuccess: (_, variables) => {
      if (variables.mode === "openShort") {
        setSuccessMessage(
          `Short position opened for ${selectedAsset?.symbol || "asset"}`,
        );
      } else {
        setSuccessMessage(
          `Successfully closed ${selectedTrade?.assetSymbol || "position"}`,
        );
      }

      setTimeout(() => {
        window.location.reload();
      }, 3000);
    },
  });

  // --------------------------------------------------
  // Search handlers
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
  // Position selection
  // --------------------------------------------------

  const handleTradeSelect = (e) => {
    const positionId = e.target.value;

    validation.setFieldValue("positionId", positionId);
    validation.setFieldValue("amount", "");
  };

  // --------------------------------------------------
  // Mode switching
  // --------------------------------------------------

  const handleModeChange = (mode) => {
    if (mutation.isPending) return;

    setSellMode(mode);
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
        leverage: executionType === "leverage" ? "1" : "",
        executionType,
        entry: "",
        sl: "",
        tp: "",
        interval: "",
      },
    });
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
    if (isOpenShort && selectedAsset && validation.values.amount) {
      const amount = Number(validation.values.amount);

      setQty(
        currentPrice > 0 && Number.isFinite(amount) ? amount / currentPrice : 0,
      );

      return;
    }

    if (!isOpenShort && selectedTrade && validation.values.amount) {
      const amount = Number(validation.values.amount);

      setQty(
        currentPrice > 0 && Number.isFinite(amount) ? amount / currentPrice : 0,
      );

      return;
    }

    setQty(0);
  }, [
    isOpenShort,
    selectedAsset,
    selectedTrade,
    validation.values.amount,
    currentPrice,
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

  const positionValue = Number(
    selectedTrade?.performance?.currentValue ??
      selectedTrade?.currentValue ??
      0,
  );

  const enteredAmount = Number(validation.values.amount || 0);

  const transactionFee = enteredAmount * 0.0005;

  const shortPower = selectedAcct?.balance?.available || 0;
  const boostedPower = shortPower * (selectedAcct?.maxLeverage || 1);

  const buyShortPower =
    investOptions && executionType === "leverage" ? boostedPower : shortPower;

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="p-3">
      {/* Operation mode */}

      <Col className="mb-3">
        <Label className="form-label">Sell Operation</Label>

        <div className="d-flex gap-2">
          <button
            type="button"
            className={`btn w-50 ${
              !isOpenShort ? "btn-danger" : "btn-outline-danger"
            }`}
            onClick={() => handleModeChange("closeLong")}
          >
            Close Long
          </button>

          <button
            type="button"
            className={`btn w-50 ${
              isOpenShort ? "btn-danger" : "btn-outline-danger"
            }`}
            onClick={() => handleModeChange("openShort")}
          >
            Open Short
          </button>
        </div>

        <small className="text-muted d-block mt-2">
          {isOpenShort
            ? "Open a new position by selling an asset."
            : "Sell part or all of an existing long position."}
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

            if (!isOpenShort) {
              validation.setFieldValue("positionId", "");
              validation.setFieldValue("amount", "");
            }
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

        {isOpenShort && selectedAcct && (
          <div className="mt-2 text-muted">
            Available Balance: {currency?.sign}
            {numeral(buyShortPower).format("0,0.00")}
          </div>
        )}
      </Col>

      {/* Open Short: asset search */}

      {isOpenShort && (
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
                style={{ maxHeight: "200px", overflowY: "auto" }}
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
                          ${formatCurrency(asset.currentPrice)}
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
                    onError={(e) => {
                      e.target.src = "/default-avatar.png";
                    }}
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
                    {formatter.format(currentPrice)}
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

      {/* Close Long: existing positions */}

      {!isOpenShort && (
        <Col>
          <div className="mb-3">
            <Label htmlFor="positionId" className="form-label">
              Open Long Position <span className="text-danger">*</span>
            </Label>

            <Input
              name="positionId"
              type="select"
              onChange={handleTradeSelect}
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
                No open long positions found in this account.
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

      {/* Execution options: Open Short only */}

      {isOpenShort && (
        <>
          {validation.values.executionType === "leverage" && (
            <Col className="mb-3">
              <Label className="form-label">
                Leverage <span className="text-danger">*</span>
              </Label>

              <Input
                name="leverage"
                type="select"
                onChange={validation.handleChange}
                onBlur={validation.handleBlur}
                value={validation.values.leverage}
                invalid={
                  validation.touched.leverage && !!validation.errors.leverage
                }
              >
                <option value="">Select Leverage</option>
                <option value="2">2x</option>
                <option value="5">5x</option>
                <option value="10">10x</option>
                <option value="20">20x</option>
                <option value="30">30x</option>
                <option value="50">50x</option>
              </Input>

              {validation.touched.leverage && validation.errors.leverage && (
                <FormFeedback type="invalid">
                  {validation.errors.leverage}
                </FormFeedback>
              )}
            </Col>
          )}

          {validation.values.executionType === "stoploss" && (
            <>
              <Col className="mb-3">
                <Label className="form-label">Leverage</Label>

                <Input
                  name="leverage"
                  type="select"
                  onChange={validation.handleChange}
                  value={validation.values.leverage}
                >
                  <option value="">Select Leverage</option>
                  <option value="2">2x</option>
                  <option value="5">5x</option>
                  <option value="10">10x</option>
                  <option value="20">20x</option>
                  <option value="30">30x</option>
                  <option value="50">50x</option>
                </Input>
              </Col>

              <Col className="mb-3">
                <Label className="form-label">
                  Stop Loss <span className="text-danger">*</span>
                </Label>

                <Input
                  name="sl"
                  type="number"
                  step="any"
                  placeholder="Stop loss price"
                  onChange={validation.handleChange}
                  onBlur={validation.handleBlur}
                  value={validation.values.sl}
                  invalid={validation.touched.sl && !!validation.errors.sl}
                />

                {validation.touched.sl && validation.errors.sl && (
                  <FormFeedback type="invalid">
                    {validation.errors.sl}
                  </FormFeedback>
                )}
              </Col>
            </>
          )}

          {validation.values.executionType === "takeprofit" && (
            <Col className="mb-3">
              <Label className="form-label">
                Take Profit <span className="text-danger">*</span>
              </Label>

              <Input
                name="tp"
                type="number"
                step="any"
                placeholder="Take profit price"
                onChange={validation.handleChange}
                onBlur={validation.handleBlur}
                value={validation.values.tp}
                invalid={validation.touched.tp && !!validation.errors.tp}
              />

              {validation.touched.tp && validation.errors.tp && (
                <FormFeedback type="invalid">
                  {validation.errors.tp}
                </FormFeedback>
              )}
            </Col>
          )}

          {validation.values.executionType === "limit" && (
            <>
              <Col className="mb-3">
                <Label className="form-label">
                  Entry Price <span className="text-danger">*</span>
                </Label>

                <Input
                  name="entry"
                  type="number"
                  step="any"
                  placeholder="Entry price"
                  onChange={validation.handleChange}
                  onBlur={validation.handleBlur}
                  value={validation.values.entry}
                />

                {validation.touched.entry && validation.errors.entry && (
                  <FormFeedback type="invalid" className="d-block">
                    {validation.errors.entry}
                  </FormFeedback>
                )}
              </Col>

              <Col className="mb-3">
                <Label className="form-label">
                  Interval <span className="text-danger">*</span>
                </Label>

                <Input
                  name="interval"
                  type="text"
                  placeholder="e.g. 15m, 1h"
                  onChange={validation.handleChange}
                  onBlur={validation.handleBlur}
                  value={validation.values.interval}
                />

                {validation.touched.interval && validation.errors.interval && (
                  <FormFeedback className="d-block">
                    {validation.errors.interval}
                  </FormFeedback>
                )}
              </Col>

              <Col className="mb-3">
                <Label className="form-label">
                  Stop Loss <span className="text-danger">*</span>
                </Label>

                <Input
                  name="sl"
                  type="number"
                  step="any"
                  placeholder="Stop loss price"
                  onChange={validation.handleChange}
                  onBlur={validation.handleBlur}
                  value={validation.values.sl}
                />

                {validation.touched.sl && validation.errors.sl && (
                  <FormFeedback className="d-block">
                    {validation.errors.sl}
                  </FormFeedback>
                )}
              </Col>

              <Col className="mb-3">
                <Label className="form-label">
                  Take Profit <span className="text-danger">*</span>
                </Label>

                <Input
                  name="tp"
                  type="number"
                  step="any"
                  placeholder="Take profit price"
                  onChange={validation.handleChange}
                  onBlur={validation.handleBlur}
                  value={validation.values.tp}
                />

                {validation.touched.tp && validation.errors.tp && (
                  <FormFeedback className="d-block">
                    {validation.errors.tp}
                  </FormFeedback>
                )}
              </Col>
            </>
          )}
        </>
      )}

      {/* Amount */}

      <Col className="mb-3 mt-3">
        <Label htmlFor="amount" className="form-label">
          {isOpenShort ? "Short Amount" : "Amount to Close"}{" "}
          <span className="text-danger">*</span>
        </Label>

        <Input
          id="amount"
          name="amount"
          type="number"
          step="any"
          min="0.01"
          max={!isOpenShort ? positionValue : undefined}
          placeholder="0.00"
          onChange={validation.handleChange}
          onBlur={validation.handleBlur}
          value={validation.values.amount || ""}
          invalid={validation.touched.amount && !!validation.errors.amount}
          autoComplete="off"
          disabled={!isOpenShort && !selectedTrade}
        />

        {validation.touched.amount && validation.errors.amount && (
          <FormFeedback>{validation.errors.amount}</FormFeedback>
        )}

        {!isOpenShort && selectedTrade && (
          <div className="d-flex justify-content-between mt-2">
            <small className="text-muted">Available to close</small>

            <small className="fw-semibold">
              {currency?.sign}
              {numeral(positionValue).format("0,0.00")}
            </small>
          </div>
        )}
      </Col>

      {/* Order summary */}

      <Col>
        <div className="mt-3 py-3 px-4">
          <div className="d-flex mb-2">
            <div className="flex-grow-1">
              <p className="mb-0">Estimated Quantity</p>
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
              <h6 className="mb-0">{formatter.format(currentPrice || 0)}</h6>
            </div>
          </div>

          <div className="d-flex mb-2">
            <div className="flex-grow-1">
              <p className="mb-0">
                Estimated Transaction Fee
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

          <div className="d-flex mt-2 pt-2 border-top">
            <div className="flex-grow-1">
              <p className="mb-0 fw-bold">Amount</p>
            </div>

            <div className="flex-shrink-0">
              <h6 className="mb-0 fw-bold">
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
            className="btn w-100 btn-danger d-flex align-items-center justify-content-center gap-2"
            disabled={
              mutation.isPending ||
              (!isOpenShort && !selectedTrade) ||
              (isOpenShort && !selectedAsset)
            }
          >
            {mutation.isPending && <Spinner size="sm" />}

            <span>
              {mutation.isPending
                ? "Processing..."
                : isOpenShort
                  ? "Place Short Order"
                  : "Place Sell Order"}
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

export default SellForm;
