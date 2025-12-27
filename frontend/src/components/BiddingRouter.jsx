import { useSearchParams } from 'react-router-dom'
import BiddingPage from '../pages/borrower/BiddingPage'
import MyBiddings from '../pages/borrower/MyBiddings'

export default function BiddingRouter() {
  const [searchParams] = useSearchParams()
  const itemId = searchParams.get('item')
  
  // If item query param exists, show bidding details page
  // Otherwise, show the list of biddings
  if (itemId) {
    return <BiddingPage />
  }
  
  return <MyBiddings />
}
