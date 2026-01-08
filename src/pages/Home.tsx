import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import {
  Send,
  Loader2,
  Check,
  X,
  Edit,
  Trash2,
  Plus,
  ArrowLeft,
  Download,
  RefreshCw,
  User,
  Bot,
  CheckCircle,
  XCircle,
  AlertCircle,
  DollarSign,
  Calendar,
  CreditCard
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'

// Agent IDs
const COLLECTOR_AGENT_ID = "695fda8d5e0239738a8365d5"
const VALIDATOR_AGENT_ID = "695fdab8c57d451439d4961d"

// TypeScript Interfaces based on schemas
interface Transaction {
  id?: string
  merchant: string
  amount: number
  date: string
  type: string
}

interface CollectorResult {
  message: string
  transactions_collected: Transaction[]
  collection_complete: boolean
  next_action: string
}

interface TransactionMatch {
  recalled: Transaction
  actual: Transaction
  match_score: number
  matched: boolean
}

interface ValidatorResult {
  verification_status: string
  confidence_score: number
  transaction_matches: TransactionMatch[]
  summary: string
}

interface ChatMessage {
  role: 'user' | 'agent'
  content: string
  timestamp: Date
}

type Stage = 'collection' | 'review' | 'results'

// Chat Bubble Component
function ChatBubble({ message }: { message: ChatMessage }) {
  const isAgent = message.role === 'agent'

  return (
    <div className={cn(
      "flex gap-3 mb-4",
      isAgent ? "justify-start" : "justify-end"
    )}>
      {isAgent && (
        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
          <Bot className="w-5 h-5 text-blue-600" />
        </div>
      )}
      <div className={cn(
        "max-w-[80%] rounded-lg px-4 py-2",
        isAgent
          ? "bg-blue-50 text-gray-900"
          : "bg-gray-100 text-gray-900"
      )}>
        <p className="text-sm">{message.content}</p>
        <span className="text-xs text-gray-500 mt-1 block">
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
      {!isAgent && (
        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
          <User className="w-5 h-5 text-gray-600" />
        </div>
      )}
    </div>
  )
}

// Transaction Card Component
function TransactionCard({
  transaction,
  onEdit,
  onDelete,
  showActions = true
}: {
  transaction: Transaction
  onEdit?: () => void
  onDelete?: () => void
  showActions?: boolean
}) {
  return (
    <Card className="mb-3">
      <CardContent className="pt-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-blue-600" />
              <h4 className="font-semibold text-gray-900">{transaction.merchant}</h4>
            </div>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="flex items-center gap-1">
                <DollarSign className="w-3 h-3 text-gray-500" />
                <span className="text-gray-700">${transaction.amount.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-gray-500" />
                <span className="text-gray-700">{transaction.date}</span>
              </div>
              <div>
                <Badge variant="outline" className="text-xs">
                  {transaction.type}
                </Badge>
              </div>
            </div>
          </div>
          {showActions && (
            <div className="flex gap-2 ml-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={onEdit}
                className="h-8 w-8 p-0"
              >
                <Edit className="w-4 h-4 text-gray-600" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onDelete}
                className="h-8 w-8 p-0"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// Progress Stepper Component
function ProgressStepper({ currentStage }: { currentStage: Stage }) {
  const steps = [
    { id: 'collection', label: 'Collection', stage: 'collection' as Stage },
    { id: 'review', label: 'Review', stage: 'review' as Stage },
    { id: 'verification', label: 'Verification', stage: 'results' as Stage },
    { id: 'results', label: 'Results', stage: 'results' as Stage }
  ]

  const getCurrentStepIndex = () => {
    if (currentStage === 'collection') return 0
    if (currentStage === 'review') return 1
    return 2
  }

  const currentIndex = getCurrentStepIndex()

  return (
    <div className="w-full">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => (
          <div key={step.id} className="flex items-center flex-1">
            <div className="flex flex-col items-center">
              <div className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center font-semibold",
                index <= currentIndex
                  ? "bg-blue-600 text-white"
                  : "bg-gray-200 text-gray-500"
              )}>
                {index < currentIndex ? (
                  <Check className="w-5 h-5" />
                ) : (
                  <span>{index + 1}</span>
                )}
              </div>
              <span className={cn(
                "text-xs mt-2 font-medium",
                index <= currentIndex ? "text-blue-600" : "text-gray-500"
              )}>
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 && (
              <div className="flex-1 h-0.5 mx-2 -mt-6">
                <div className={cn(
                  "h-full",
                  index < currentIndex ? "bg-blue-600" : "bg-gray-200"
                )} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// Confidence Meter Component
function ConfidenceMeter({ score }: { score: number }) {
  const getColor = () => {
    if (score >= 80) return "bg-green-500"
    if (score >= 60) return "bg-yellow-500"
    return "bg-red-500"
  }

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-gray-700">Confidence Score</span>
        <span className="text-2xl font-bold text-gray-900">{score}%</span>
      </div>
      <Progress value={score} className="h-3" />
      <div className="flex justify-between text-xs text-gray-500 mt-1">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
    </div>
  )
}

// Verification Badge Component
function VerificationBadge({ status }: { status: string }) {
  const getStyles = () => {
    const normalized = status.toLowerCase()
    if (normalized.includes('verified') || normalized.includes('success')) {
      return {
        bg: "bg-green-100",
        border: "border-green-500",
        text: "text-green-700",
        icon: <CheckCircle className="w-6 h-6" />
      }
    }
    if (normalized.includes('partial')) {
      return {
        bg: "bg-yellow-100",
        border: "border-yellow-500",
        text: "text-yellow-700",
        icon: <AlertCircle className="w-6 h-6" />
      }
    }
    return {
      bg: "bg-red-100",
      border: "border-red-500",
      text: "text-red-700",
      icon: <XCircle className="w-6 h-6" />
    }
  }

  const styles = getStyles()

  return (
    <div className={cn(
      "inline-flex items-center gap-3 px-6 py-3 rounded-lg border-2",
      styles.bg,
      styles.border
    )}>
      <div className={styles.text}>
        {styles.icon}
      </div>
      <span className={cn("text-xl font-bold", styles.text)}>
        {status}
      </span>
    </div>
  )
}

// Transaction Match Row Component
function TransactionMatchRow({ match }: { match: TransactionMatch }) {
  // Safety check for undefined recalled/actual data
  if (!match || !match.recalled || !match.actual) {
    return null
  }

  const isMatch = match.matched ?? false
  const score = match.match_score ?? 0

  return (
    <div className={cn(
      "grid grid-cols-3 gap-4 p-4 rounded-lg border-2 mb-3",
      isMatch ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
    )}>
      <div>
        <p className="text-xs font-semibold text-gray-500 mb-1">Recalled</p>
        <p className="font-medium text-gray-900">{match.recalled.merchant || 'N/A'}</p>
        <p className="text-sm text-gray-700">${(match.recalled.amount ?? 0).toFixed(2)}</p>
        <p className="text-xs text-gray-600">{match.recalled.date || 'N/A'}</p>
      </div>

      <div className="flex flex-col items-center justify-center">
        {isMatch ? (
          <Check className="w-6 h-6 text-green-600 mb-1" />
        ) : (
          <X className="w-6 h-6 text-red-600 mb-1" />
        )}
        <span className={cn(
          "text-sm font-semibold",
          isMatch ? "text-green-700" : "text-red-700"
        )}>
          {score.toFixed(1)}% Match
        </span>
      </div>

      <div>
        <p className="text-xs font-semibold text-gray-500 mb-1">Actual</p>
        <p className="font-medium text-gray-900">{match.actual.merchant || 'N/A'}</p>
        <p className="text-sm text-gray-700">${(match.actual.amount ?? 0).toFixed(2)}</p>
        <p className="text-xs text-gray-600">{match.actual.date || 'N/A'}</p>
      </div>
    </div>
  )
}

// Main Component
export default function Home() {
  // State
  const [stage, setStage] = useState<Stage>('collection')
  const [accountId, setAccountId] = useState('')
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [userInput, setUserInput] = useState('')
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [collectionComplete, setCollectionComplete] = useState(false)
  const [validationResults, setValidationResults] = useState<ValidatorResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [typing, setTyping] = useState(false)
  const [sessionId] = useState(() => `session_${Date.now()}`)
  const [userId] = useState(() => `user_${Date.now()}`)

  const chatEndRef = useRef<HTMLDivElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages, typing])

  // Start verification - initial call to collector agent
  const startVerification = async () => {
    if (!accountId.trim()) return

    setLoading(true)
    try {
      const result = await callAIAgent(
        `Start transaction collection for account: ${accountId}`,
        COLLECTOR_AGENT_ID,
        { user_id: userId, session_id: sessionId }
      )

      if (result.success && result.response.status === 'success') {
        const data = result.response.result as CollectorResult

        // Add agent message
        setChatMessages([{
          role: 'agent',
          content: data.message,
          timestamp: new Date()
        }])

        // Update transactions if any
        if (data.transactions_collected && data.transactions_collected.length > 0) {
          setTransactions(data.transactions_collected)
        }

        setCollectionComplete(data.collection_complete)
      }
    } catch (error) {
      setChatMessages([{
        role: 'agent',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      }])
    } finally {
      setLoading(false)
    }
  }

  // Send message to collector agent
  const sendMessage = async () => {
    if (!userInput.trim() || loading) return

    const userMessage = userInput.trim()
    setUserInput('')

    // Add user message to chat
    setChatMessages(prev => [...prev, {
      role: 'user',
      content: userMessage,
      timestamp: new Date()
    }])

    setTyping(true)
    setLoading(true)

    try {
      const result = await callAIAgent(
        userMessage,
        COLLECTOR_AGENT_ID,
        { user_id: userId, session_id: sessionId }
      )

      if (result.success && result.response.status === 'success') {
        const data = result.response.result as CollectorResult

        // Add agent response
        setChatMessages(prev => [...prev, {
          role: 'agent',
          content: data.message,
          timestamp: new Date()
        }])

        // Update transactions
        if (data.transactions_collected && data.transactions_collected.length > 0) {
          setTransactions(data.transactions_collected)
        }

        setCollectionComplete(data.collection_complete)
      }
    } catch (error) {
      setChatMessages(prev => [...prev, {
        role: 'agent',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      }])
    } finally {
      setTyping(false)
      setLoading(false)
    }
  }

  // Complete collection and move to review
  const completeCollection = () => {
    if (transactions.length === 0) {
      setChatMessages(prev => [...prev, {
        role: 'agent',
        content: 'Please collect at least one transaction before proceeding.',
        timestamp: new Date()
      }])
      return
    }
    setStage('review')
  }

  // Add transaction manually
  const [showAddForm, setShowAddForm] = useState(false)
  const [newTransaction, setNewTransaction] = useState<Transaction>({
    merchant: '',
    amount: 0,
    date: '',
    type: 'purchase'
  })

  const addTransaction = () => {
    if (!newTransaction.merchant || !newTransaction.amount || !newTransaction.date) {
      return
    }

    setTransactions(prev => [...prev, { ...newTransaction, id: `txn_${Date.now()}` }])
    setNewTransaction({ merchant: '', amount: 0, date: '', type: 'purchase' })
    setShowAddForm(false)
  }

  // Delete transaction
  const deleteTransaction = (index: number) => {
    setTransactions(prev => prev.filter((_, i) => i !== index))
  }

  // Edit transaction
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editTransaction, setEditTransaction] = useState<Transaction | null>(null)

  const startEdit = (index: number) => {
    setEditingIndex(index)
    setEditTransaction({ ...transactions[index] })
  }

  const saveEdit = () => {
    if (editingIndex !== null && editTransaction) {
      setTransactions(prev => prev.map((txn, i) =>
        i === editingIndex ? editTransaction : txn
      ))
      setEditingIndex(null)
      setEditTransaction(null)
    }
  }

  // Verify transactions
  const verifyTransactions = async () => {
    setLoading(true)
    setStage('results')

    try {
      // Format transactions for validation
      const transactionData = JSON.stringify({
        account_id: accountId,
        recalled_transactions: transactions
      })

      const result = await callAIAgent(
        transactionData,
        VALIDATOR_AGENT_ID,
        { user_id: userId, session_id: sessionId }
      )

      if (result.success && result.response.result) {
        const data = result.response.result as ValidatorResult

        // Ensure transaction_matches is an array and has proper structure
        const validatedData: ValidatorResult = {
          verification_status: data.verification_status || 'Failed',
          confidence_score: data.confidence_score ?? 0,
          transaction_matches: Array.isArray(data.transaction_matches)
            ? data.transaction_matches.filter(match => match && match.recalled && match.actual)
            : [],
          summary: data.summary || 'Verification completed.'
        }

        setValidationResults(validatedData)
      } else {
        setValidationResults({
          verification_status: 'Failed',
          confidence_score: 0,
          transaction_matches: [],
          summary: 'Verification failed - no valid response received.'
        })
      }
    } catch (error) {
      setValidationResults({
        verification_status: 'Failed',
        confidence_score: 0,
        transaction_matches: [],
        summary: 'Verification failed due to an error.'
      })
    } finally {
      setLoading(false)
    }
  }

  // Reset and start new verification
  const startNew = () => {
    setStage('collection')
    setAccountId('')
    setChatMessages([])
    setUserInput('')
    setTransactions([])
    setCollectionComplete(false)
    setValidationResults(null)
    setShowAddForm(false)
  }

  // Download report
  const downloadReport = () => {
    if (!validationResults) return

    const reportData = {
      account_id: accountId,
      verification_status: validationResults.verification_status,
      confidence_score: validationResults.confidence_score,
      summary: validationResults.summary,
      transaction_matches: validationResults.transaction_matches,
      timestamp: new Date().toISOString()
    }

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `verification-report-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Transaction Verification Assistant</h1>
                <p className="text-sm text-gray-600">Secure identity verification through transaction recall</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Progress Stepper */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <ProgressStepper currentStage={stage} />
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        {/* Stage 1: Collection Phase */}
        {stage === 'collection' && (
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Left Column - Account Input & Summary */}
            <div className="space-y-6">
              {/* Account Input */}
              {chatMessages.length === 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-gray-900">Start Verification</CardTitle>
                    <CardDescription>Enter your account identifier to begin</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="account" className="text-gray-900">Account Identifier</Label>
                      <Input
                        id="account"
                        type="text"
                        placeholder="Enter account ID or email"
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        className="mt-1"
                        disabled={loading}
                      />
                    </div>
                    <Button
                      onClick={startVerification}
                      disabled={!accountId.trim() || loading}
                      className="w-full bg-blue-600 hover:bg-blue-700"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Starting...
                        </>
                      ) : (
                        'Start Verification'
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Transaction Summary */}
              {transactions.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-gray-900">Collected Transactions</CardTitle>
                    <CardDescription>{transactions.length} transaction(s) collected</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[300px] pr-4">
                      {transactions.map((txn, index) => (
                        <TransactionCard
                          key={index}
                          transaction={txn}
                          showActions={false}
                        />
                      ))}
                    </ScrollArea>
                  </CardContent>
                  <CardFooter>
                    <Button
                      onClick={completeCollection}
                      className="w-full bg-green-600 hover:bg-green-700"
                      disabled={loading}
                    >
                      I'm Done - Review Transactions
                    </Button>
                  </CardFooter>
                </Card>
              )}
            </div>

            {/* Right Column - Chat Interface */}
            <Card className="flex flex-col h-[600px]">
              <CardHeader>
                <CardTitle className="text-gray-900">Conversation</CardTitle>
                <CardDescription>Chat with the assistant to recall your transactions</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col p-0">
                <ScrollArea className="flex-1 px-6">
                  {chatMessages.map((msg, index) => (
                    <ChatBubble key={index} message={msg} />
                  ))}
                  {typing && (
                    <div className="flex gap-3 mb-4">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                        <Bot className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="bg-blue-50 rounded-lg px-4 py-2">
                        <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </ScrollArea>

                {chatMessages.length > 0 && (
                  <>
                    <Separator />
                    <div className="p-4">
                      <div className="flex gap-2">
                        <Input
                          placeholder="Type your message..."
                          value={userInput}
                          onChange={(e) => setUserInput(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                          disabled={loading}
                        />
                        <Button
                          onClick={sendMessage}
                          disabled={!userInput.trim() || loading}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          <Send className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Stage 2: Review Screen */}
        {stage === 'review' && (
          <div className="max-w-3xl mx-auto">
            <Card>
              <CardHeader>
                <CardTitle className="text-gray-900">Review Your Transactions</CardTitle>
                <CardDescription>
                  Review, edit, or add transactions before verification
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Transaction List */}
                {transactions.map((txn, index) => (
                  <div key={index}>
                    {editingIndex === index ? (
                      <Card className="border-2 border-blue-500">
                        <CardContent className="pt-4 space-y-3">
                          <div>
                            <Label className="text-gray-900">Merchant</Label>
                            <Input
                              value={editTransaction?.merchant || ''}
                              onChange={(e) => setEditTransaction(prev =>
                                prev ? { ...prev, merchant: e.target.value } : null
                              )}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label className="text-gray-900">Amount</Label>
                              <Input
                                type="number"
                                step="0.01"
                                value={editTransaction?.amount || 0}
                                onChange={(e) => setEditTransaction(prev =>
                                  prev ? { ...prev, amount: parseFloat(e.target.value) } : null
                                )}
                              />
                            </div>
                            <div>
                              <Label className="text-gray-900">Date</Label>
                              <Input
                                type="text"
                                value={editTransaction?.date || ''}
                                onChange={(e) => setEditTransaction(prev =>
                                  prev ? { ...prev, date: e.target.value } : null
                                )}
                              />
                            </div>
                          </div>
                          <div>
                            <Label className="text-gray-900">Type</Label>
                            <Input
                              value={editTransaction?.type || ''}
                              onChange={(e) => setEditTransaction(prev =>
                                prev ? { ...prev, type: e.target.value } : null
                              )}
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button onClick={saveEdit} className="bg-blue-600 hover:bg-blue-700">
                              <Check className="w-4 h-4 mr-2" />
                              Save
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => {
                                setEditingIndex(null)
                                setEditTransaction(null)
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ) : (
                      <TransactionCard
                        transaction={txn}
                        onEdit={() => startEdit(index)}
                        onDelete={() => deleteTransaction(index)}
                      />
                    )}
                  </div>
                ))}

                {/* Add Transaction Form */}
                {showAddForm ? (
                  <Card className="border-2 border-green-500">
                    <CardContent className="pt-4 space-y-3">
                      <div>
                        <Label className="text-gray-900">Merchant</Label>
                        <Input
                          placeholder="e.g., Amazon, Starbucks"
                          value={newTransaction.merchant}
                          onChange={(e) => setNewTransaction(prev =>
                            ({ ...prev, merchant: e.target.value })
                          )}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-gray-900">Amount</Label>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={newTransaction.amount || ''}
                            onChange={(e) => setNewTransaction(prev =>
                              ({ ...prev, amount: parseFloat(e.target.value) || 0 })
                            )}
                          />
                        </div>
                        <div>
                          <Label className="text-gray-900">Date</Label>
                          <Input
                            type="text"
                            placeholder="Jan 5, 2026"
                            value={newTransaction.date}
                            onChange={(e) => setNewTransaction(prev =>
                              ({ ...prev, date: e.target.value })
                            )}
                          />
                        </div>
                      </div>
                      <div>
                        <Label className="text-gray-900">Type</Label>
                        <Input
                          placeholder="purchase, payment, etc."
                          value={newTransaction.type}
                          onChange={(e) => setNewTransaction(prev =>
                            ({ ...prev, type: e.target.value })
                          )}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={addTransaction}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Add Transaction
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setShowAddForm(false)
                            setNewTransaction({ merchant: '', amount: 0, date: '', type: 'purchase' })
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => setShowAddForm(true)}
                    className="w-full border-dashed border-2"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Transaction
                  </Button>
                )}
              </CardContent>
              <CardFooter className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setStage('collection')}
                  className="flex-1"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Go Back
                </Button>
                <Button
                  onClick={verifyTransactions}
                  disabled={transactions.length === 0 || loading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    'Verify Transactions'
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>
        )}

        {/* Stage 3: Results Screen */}
        {stage === 'results' && (
          <div className="max-w-4xl mx-auto space-y-6">
            {loading ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
                  <p className="text-gray-700 font-medium">Verifying your transactions...</p>
                  <p className="text-sm text-gray-500 mt-2">This may take a few moments</p>
                </CardContent>
              </Card>
            ) : validationResults ? (
              <>
                {/* Status Card */}
                <Card>
                  <CardContent className="py-8 text-center space-y-6">
                    <VerificationBadge status={validationResults.verification_status} />

                    <div className="max-w-md mx-auto">
                      <ConfidenceMeter score={validationResults.confidence_score} />
                    </div>

                    <div className="bg-gray-50 rounded-lg p-4 max-w-2xl mx-auto">
                      <p className="text-sm text-gray-700">{validationResults.summary}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Transaction Matches */}
                {validationResults.transaction_matches && validationResults.transaction_matches.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-gray-900">Transaction Comparison</CardTitle>
                      <CardDescription>
                        Detailed comparison of recalled vs actual transactions
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {validationResults.transaction_matches.map((match, index) => (
                        <TransactionMatchRow key={index} match={match} />
                      ))}
                    </CardContent>
                  </Card>
                )}

                {/* Actions */}
                <div className="flex gap-4">
                  <Button
                    onClick={startNew}
                    className="flex-1 bg-blue-600 hover:bg-blue-700"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Start New Verification
                  </Button>
                  <Button
                    onClick={downloadReport}
                    variant="outline"
                    className="flex-1"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Report
                  </Button>
                </div>
              </>
            ) : (
              <Card>
                <CardContent className="py-8 text-center">
                  <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
                  <p className="text-gray-700 font-medium">Verification failed</p>
                  <Button onClick={startNew} className="mt-4 bg-blue-600 hover:bg-blue-700">
                    Try Again
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
