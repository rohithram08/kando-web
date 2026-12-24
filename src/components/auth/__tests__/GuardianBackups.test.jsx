import React from 'react'
import {it,expect,vi,afterEach} from 'vitest'
import {render,screen,fireEvent,cleanup} from '@testing-library/react'
import GuardianBackups from '../GuardianBackups'
import {get,post} from '../../../api/client'
vi.mock('../../../api/client',()=>({get:vi.fn(),put:vi.fn(),del:vi.fn(),post:vi.fn()}))
afterEach(()=>{cleanup();vi.resetAllMocks()})
it('leaves verification off until configured',async()=>{
  get.mockResolvedValueOnce({available:false}).mockResolvedValueOnce([])
  render(<GuardianBackups/>)
  fireEvent.click(screen.getByText('Check guardian backup access'))
  await screen.findByText(/No active approvals/)
  expect(screen.queryByLabelText('Approval code')).toBeNull()
  expect(post).not.toHaveBeenCalled()
})
it('submits the one-time code and slot without any learner information',async()=>{
  get.mockResolvedValueOnce({available:true,reference:'guardian-ref'}).mockResolvedValueOnce([]).mockResolvedValueOnce([{slot:2,revision:0,expiresAt:'2030-01-01'}])
  render(<GuardianBackups/>)
  fireEvent.click(screen.getByText('Check guardian backup access'))
  await screen.findByText('guardian-ref')
  const code=screen.getByLabelText('Approval code')
  fireEvent.change(code,{target:{value:'1234567890abcdef'}})
  fireEvent.change(screen.getByLabelText(/Backup slot/),{target:{value:'2'}})
  fireEvent.click(screen.getByText('Verify approval'))
  await screen.findByText(/Slot 3 · expires/)
  expect(post).toHaveBeenCalledWith('/privacy/vault/approval',{slot:2,code:'1234567890abcdef'})
  expect(code.value).toBe('')
})
