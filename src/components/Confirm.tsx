import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import Modal from './Modal'

interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
}

const ConfirmCtx = createContext<{
  confirm: (opts: ConfirmOptions) => Promise<boolean>
}>({
  confirm: async () => false,
})

export function useConfirm() {
  return useContext(ConfirmCtx)
}

export default function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setState({ ...opts, resolve })
    })
  }, [])

  const close = (value: boolean) => {
    state?.resolve(value)
    setState(null)
  }

  return (
    <ConfirmCtx.Provider value={{ confirm }}>
      {children}
      {state && (
        <Modal
          title={state.title}
          onClose={() => close(false)}
          footer={
            <>
              <button className="btn" onClick={() => close(false)}>
                Cancel
              </button>
              <button
                className={`btn ${state.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => close(true)}
              >
                {state.confirmLabel ?? 'Confirm'}
              </button>
            </>
          }
        >
          <p className="text-muted" style={{ margin: 0 }}>
            {state.message}
          </p>
        </Modal>
      )}
    </ConfirmCtx.Provider>
  )
}
