package server

import "testing"

func TestMixedSalePreservesProducerRights(t *testing.T) {
	items := []saleItemInput{
		{ProductID: "coffee", SalePrice: 10000, Quantity: 1},
		{ProductID: "brownies", SalePrice: 12000, Quantity: 1},
	}
	stock := map[itemGroup][]saleAllocation{
		{ProductID: "coffee", Price: 10000}:   {{ProductID: "coffee", SalePrice: 10000, Quantity: 1}},
		{ProductID: "brownies", Price: 12000}: {{ProductID: "brownies", SalePrice: 12000, SettlementPrice: 9000, Quantity: 2, ShipmentID: "shipment"}},
	}
	quote, err := allocateSale(items, stock)
	if err != nil {
		t.Fatal(err)
	}
	if quote.Total != 22000 || quote.Own != 10000 || quote.Payable != 9000 || quote.RetailerShare != 3000 || quote.ConsignmentGross != 12000 {
		t.Fatalf("incorrect allocation: %+v", quote)
	}
	items[0].Quantity = 2
	if _, err = allocateSale(items, stock); err == nil {
		t.Fatal("insufficient stock must reject the entire sale")
	}
}
